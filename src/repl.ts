import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import * as readline from 'readline'; // Keep this import for utility functions
// Using require for chalk to avoid ESM issues
// eslint-disable-next-line @typescript-eslint/no-var-requires
const chalk = require('chalk');
// Use inquirer for input handling to avoid the character duplication issue
// eslint-disable-next-line @typescript-eslint/no-var-requires
const inquirer = require('inquirer');

import { Message } from './types/messages';
import { loadSystemPrompt } from './config/systemPrompt';
import { queryAI, streamAI } from './api/ai';
import { EventBus } from './events/EventBus';
import { ModeRouter } from './orchestrator/ModeRouter';
import { logger } from './utils/logger';
import { analytics } from './utils/analytics';
import { loadTools, executeTool, getAllTools, getToolsSchema } from './tools';
import { loadSkills } from './skills/loadSkills';
import { ToolContext } from './types/tools';
import {
  initializePermissionConfig,
  savePermissionConfig,
  cleanupPermissionConfig,
} from './config/permissions-config';
import { closePrompt } from './utils/prompt';
import { collectProjectContext, loadProjectInstructions, collectGitContext, getDirectoryStructureSummary } from './utils/context';
import { getConfig, initializeConfig, ForqConfig } from './utils/config';
import { FileWatcher } from './indexing/FileWatcher';
import { ContextManager } from './context/ContextManager';
import { SessionMemory } from './agent/memory';

// Maximum number of messages to keep in history before compacting
const MAX_CONVERSATION_LENGTH = 20;

/**
 * Interactive REPL (Read-Eval-Print Loop) for the forq CLI
 * Handles user input and interacts with AI
 */
export async function startRepl(): Promise<void> {
  // Initialize configuration
  const config = initializeConfig();

  // Initialize analytics
  analytics.initialize();

  // Load available tools and skills
  await loadTools();
  await loadSkills(path.join(__dirname, 'skills'));
  console.log(
    chalk.cyan('Loaded tools: ') +
    getAllTools()
      .map((t) => t.name)
      .join(', '),
  );

  // Initialize permission config
  initializePermissionConfig();

  // Set up history file
  const historyDir = path.join(os.homedir(), '.forq');
  const historyFile = path.join(historyDir, 'history');

  // Initialize File Watcher
  const fileWatcher = new FileWatcher(3000);
  fileWatcher.startWatching(process.cwd());

  // Initialize Context Manager
  const contextManager = new ContextManager();

  if (!fs.existsSync(historyDir)) {
    fs.mkdirSync(historyDir, { recursive: true });
  }

  let history: string[] = [];
  if (fs.existsSync(historyFile)) {
    try {
      history = fs.readFileSync(historyFile, 'utf8').split('\n').filter(Boolean);
    } catch (error) {
      console.error('Error loading history:', (error as Error).message);
    }
  }

  // Create tool context based on current working directory
  const toolContext: ToolContext = {
    cwd: process.cwd(),
    logger: logger,
  };

  // Get code context to enhance system prompt
  const projectInstructions = loadProjectInstructions();
  let enhancedSystemPrompt: Message = loadSystemPrompt();

  // Initialize conversation space
  let conversation: Message[] = [];

  // Check for previous session to resume
  if (SessionMemory.hasPreviousSession()) {
    // Note: To avoid blocking the initial synchronous setup or requiring `await` at the top level,
    // we'll load the session synchronously if it exists, without prompting for simplicity in this phase.
    // Realistically, top-level await is fine in modern Node but requires module restructuring.
    const loaded = SessionMemory.loadSession();
    if (loaded) {
      conversation = loaded;
      console.log(chalk.green('Loaded previous session successfully. Type /reset to clear.'));
    }
  }

  if (conversation.length === 0) {
    // Add project instructions if available
    if (projectInstructions) {
      enhancedSystemPrompt.content += `\n\n## Project-Specific Instructions\n${projectInstructions}`;
    }

    // We won't inject git context statically here anymore.
    // Instead, the ContextManager + AgentController per-turn dynamic prompt will pull 
    // Git context and Workspace Structure to keep it fresh.

    // Initialize conversation with base enhanced system prompt
    conversation = [enhancedSystemPrompt];
  }

  // Apply configuration for prompt
  const promptStyle = config.repl?.prompt || 'forq> ';

  // Apply color scheme if configured
  const promptColor = config.repl?.colorScheme?.prompt || 'blue';
  const responseColor = config.repl?.colorScheme?.response || 'green';
  const errorColor = config.repl?.colorScheme?.error || 'red';
  const infoColor = config.repl?.colorScheme?.info || 'yellow';
  const successColor = config.repl?.colorScheme?.success || 'green';

  // Get auto-compact threshold from config or use default
  const autoCompactThreshold = config.repl?.autoCompactThreshold || MAX_CONVERSATION_LENGTH * 2;

  // Setup cleanup function for graceful exit
  function cleanup(): void {
    fileWatcher.stopWatching();
    analytics.endSession();
    savePermissionConfig();
    cleanupPermissionConfig();
    SessionMemory.saveSession(conversation); // Save session on exit
  }

  // Handle graceful exit
  process.on('SIGINT', () => {
    cleanup();
    console.log(chalk[infoColor]('\nBye!'));
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    cleanup();
    console.log(chalk[infoColor]('\nTerminated!'));
    process.exit(0);
  });

  process.on('exit', () => {
    cleanup();
  });

  /**
   * Compacts the conversation history to reduce token usage
   * Keeps the system prompt, summarizes older messages, and preserves recent messages
   * Preserves thinking blocks in assistant messages
   */
  function compactConversationHistory(): void {
    if (conversation.length <= 2) {
      console.log(chalk[infoColor]('Conversation too short to compact.'));
      return;
    }

    // Always keep the system prompt (first message)
    const systemPrompt = conversation[0];

    // If conversation is already small, don't compact
    if (conversation.length <= MAX_CONVERSATION_LENGTH) {
      console.log(chalk[infoColor]('Conversation already compact.'));
      return;
    }

    // Determine which messages to keep in full and which to summarize
    const keepCount = Math.min(MAX_CONVERSATION_LENGTH, conversation.length - 1);
    const messagesToSummarize = conversation.slice(1, -keepCount);
    const messagesToKeep = conversation.slice(-keepCount);

    // Extract thinking blocks from assistant messages to preserve them
    const assistantThinkingBlocks: Record<number, any[]> = {};

    messagesToSummarize.forEach((msg, index) => {
      if (msg.role === 'assistant' && msg.metadata?.originalContent) {
        const content = msg.metadata.originalContent;
        if (Array.isArray(content)) {
          const thinkingContent = content.filter(
            (block) => block.type === 'thinking' || block.type === 'redacted_thinking',
          );

          if (thinkingContent.length > 0) {
            assistantThinkingBlocks[index + 1] = thinkingContent; // +1 to account for system message
            logger.logAction('Preserved Thinking Blocks', {
              index: index + 1,
              count: thinkingContent.length,
              types: thinkingContent.map((block) => block.type).join(','),
            });
          }
        }
      }
    });

    // Create a summary message
    const summaryContent =
      `[This is a summary of ${messagesToSummarize.length} earlier messages in the conversation]\n\n` +
      messagesToSummarize
        .map((msg, index) => {
          let contentSummary = '';
          if (typeof msg.content === 'string') {
            contentSummary =
              msg.content.length > 100 ? msg.content.substring(0, 100) + '...' : msg.content;
          } else if (Array.isArray(msg.content)) {
            // For array content (like thinking blocks), just note the types present
            contentSummary = `[Content with ${msg.content.length} blocks: ${msg.content
              .map((block) => block.type)
              .join(', ')}]`;

            // Note if thinking blocks are being preserved
            if (assistantThinkingBlocks[index + 1]) {
              contentSummary += ` (${assistantThinkingBlocks[index + 1].length} thinking blocks preserved)`;
            }
          }

          return `${msg.role.charAt(0).toUpperCase() + msg.role.slice(1)}: ${contentSummary}`;
        })
        .join('\n\n');

    // Create a new conversation with: system prompt, summary message, and recent messages
    conversation.length = 0;
    conversation.push(systemPrompt);

    // Add summary message with metadata about preserved thinking
    conversation.push({
      role: 'system',
      content: summaryContent,
      metadata: {
        compactedConversation: true,
        preservedThinkingBlocks: Object.keys(assistantThinkingBlocks).length > 0,
        assistantThinkingBlocks: assistantThinkingBlocks,
      },
    });

    // Add the recent messages to keep
    messagesToKeep.forEach((msg) => conversation.push(msg));

    console.log(
      chalk[successColor](
        `Compacted conversation history. Summarized ${messagesToSummarize.length} messages.`,
      ),
    );
  }

  /**
   * Displays REPL configuration status
   */
  function displayConfig(): void {
    const currentConfig = getConfig();
    console.log(chalk[infoColor]('Current REPL Configuration:'));

    console.log(chalk[infoColor]('API Settings:'));
    console.log(`  Model: ${currentConfig.api?.anthropic?.model || 'default'}`);
    console.log(`  Max Tokens: ${currentConfig.api?.anthropic?.maxTokens || 'default'}`);
    console.log(`  Temperature: ${currentConfig.api?.anthropic?.temperature || 'default'}`);
    console.log(
      `  Complete Tool Cycle: ${currentConfig.api?.anthropic?.completeToolCycle !== false ? 'Yes' : 'No'}`,
    );

    console.log(chalk[infoColor]('REPL Settings:'));
    console.log(`  History Size: ${currentConfig.repl?.historySize || 'default'}`);
    console.log(
      `  Auto-Compact Threshold: ${currentConfig.repl?.autoCompactThreshold || 'default'}`,
    );

    console.log(chalk[infoColor]('Logging Settings:'));
    console.log(`  Log Level: ${currentConfig.logging?.level || 'default'}`);
    console.log(`  Log Conversation: ${currentConfig.logging?.logConversation ? 'Yes' : 'No'}`);
    console.log(`  Log Tool Calls: ${currentConfig.logging?.logToolCalls ? 'Yes' : 'No'}`);

    console.log(chalk[infoColor]('\nTo modify settings, use the config command:'));
    console.log(`  forq config --help`);
  }

  console.log(
    chalk[successColor]('Welcome to forq CLI!'),
    chalk[infoColor]('Type /help for available commands.'),
  );

  // Shared event bus and mode router for this REPL session
  const eventBus = new EventBus();
  let lastResult: any = null;
  const modeRouter = new ModeRouter(toolContext, eventBus, {
    onLog: (msg) => {
      console.log(chalk[infoColor](`[Agent] ${msg}`));
    },
    onStepStart: (step) => {
      if (step.type === 'thought') {
        console.log(chalk.gray(`[Thinking] ${step.content}`));
      } else if (step.type === 'action') {
        console.log(chalk.cyan(`[Action] ${step.content}`));
      } else if (step.type === 'observation') {
        console.log(chalk.green(`[Observation] ${step.content}`));
      } else if (step.type === 'error') {
        console.log(chalk.red(`[Error] ${step.content}`));
      }
    },
    onError: (err) => {
      console.error(chalk.red(`[Agent Error] ${err.message}`));
    }
  });

  // Main REPL loop using inquirer
  async function replLoop() {
    try {
      const historySize = config.repl?.historySize || 100;

      const { input } = await inquirer.prompt([
        {
          type: 'input',
          name: 'input',
          message: chalk[promptColor](promptStyle),
          // Handle history and tab completion within inquirer
          validate: (value: string) => true,
        },
      ]);

      const trimmedLine = input.trim();

      // Track input as a command (if it's a special command)
      if (trimmedLine.startsWith('/')) {
        analytics.trackCommand(trimmedLine.split(' ')[0]);
      }

      // Don't add empty lines or duplicates to history
      if (trimmedLine && (history.length === 0 || history[history.length - 1] !== trimmedLine)) {
        history.push(trimmedLine);
        fs.writeFileSync(historyFile, history.join('\n') + '\n');
      }

      // Handle basic REPL commands
      if (trimmedLine === '/help') {
        console.log(chalk[infoColor]('Available commands:'));
        console.log(chalk.cyan('/help') + ' - Display this help message');
        console.log(chalk.cyan('/clear') + ' - Clear the console');
        console.log(chalk.cyan('/exit') + ' - Exit the REPL');
        console.log(chalk.cyan('/reset') + ' - Reset the conversation');
        console.log(chalk.cyan('/tools') + ' - List available tools');
        console.log(chalk.cyan('/compact') + ' - Compact conversation history to reduce token usage');
        console.log(chalk.cyan('/config') + ' - Display current configuration');
        console.log(chalk.cyan('/tool-cycle') + ' - Toggle complete tool cycle feature');
        console.log(chalk.cyan('/context') + ' - Manage pinned files context (/context add <file>, /context rm <file>, /context list)');
      } else if (trimmedLine === '/clear') {
        console.clear();
      } else if (trimmedLine === '/exit') {
        cleanup();
        console.log(chalk[infoColor]('Goodbye!'));
        process.exit(0);
      } else if (trimmedLine === '/reset') {
        conversation = [enhancedSystemPrompt];
        SessionMemory.clearSession();
        contextManager.clear();
        console.clear();
        console.log(chalk.green('Conversation and context reset.'));
      } else if (trimmedLine === '/tools') {
        console.log(chalk[infoColor]('Available tools:'));
        getAllTools().forEach((tool) => {
          console.log(chalk.cyan(tool.name) + ' - ' + tool.description);
        });
      } else if (trimmedLine === '/compact') {
        compactConversationHistory();
      } else if (trimmedLine === '/config') {
        displayConfig();
      } else if (trimmedLine.startsWith('/context')) {
        const parts = trimmedLine.split(' ');
        const action = parts[1];
        const arg = parts.slice(2).join(' ');

        if (action === 'add' && arg) {
          try {
            contextManager.addFileToContext(arg);
            console.log(chalk[successColor](`Pinned ${arg} to context.`));
          } catch (e: any) {
            console.log(chalk[errorColor](e.message));
          }
        } else if (action === 'rm' && arg) {
          contextManager.removeFileFromContext(arg);
          console.log(chalk[infoColor](`Removed ${arg} from context.`));
        } else if (action === 'list') {
          const files = contextManager.getPinnedFilesList();
          if (files.length === 0) {
            console.log(chalk[infoColor]('No files currently pinned to context.'));
          } else {
            console.log(chalk[infoColor]('Pinned context files:'));
            files.forEach(f => console.log(chalk.cyan(` - ${f}`)));
          }
        } else {
          console.log(chalk.yellow('Usage: /context add <file> | /context rm <file> | /context list'));
        }
      } else if (trimmedLine === '/tool-cycle') {
        // Toggle the tool cycle setting
        const currentValue = config.api?.anthropic?.completeToolCycle;
        const newValue = !currentValue;

        if (config.api && config.api.anthropic) {
          config.api.anthropic.completeToolCycle = newValue;
          console.log(
            chalk[infoColor](`Complete tool cycle ${newValue ? 'enabled' : 'disabled'}.`),
          );
          console.log(
            chalk[infoColor](
              newValue
                ? 'Tool results will be sent back to Claude for a final response.'
                : 'Tool results will be executed without sending back to Claude.',
            ),
          );
        } else {
          console.log(
            chalk[errorColor](
              'Unable to toggle tool cycle setting. Configuration not properly initialized.',
            ),
          );
        }
      } else if (trimmedLine) {
        try {
          const userInput = trimmedLine;

          // Add user message to conversation history
          conversation.push({
            role: 'user',
            content: userInput,
          });

          // Log user message to conversation log
          logger.logConversation(`User: ${userInput}`);

          // Build dynamic context string right before invoking agent or straight chat
          const pinnedContext = contextManager.getRenderedContext();
          const gitStat = collectGitContext() || '';
          const structureSum = getDirectoryStructureSummary() || '';

          const combinedContextBlock = `${pinnedContext}\n\n${gitStat}\n\n${structureSum}`;

          // Append dynamic context seamlessly to the prompt without saving it identically into conversation history to avoid bloat
          const userPromptWithContext = userInput + '\n\n---\n## Current Environment State\n' + combinedContextBlock;

          // Run task through ModeRouter (Ask/Plan/Agent/Debug)
          console.log(chalk[promptColor]('Starting orchestrated agent execution...'));
          const result = await modeRouter.run(userPromptWithContext, {
            previousResult: lastResult || undefined,
          });
          lastResult = result;

          // Also save session state periodically
          SessionMemory.saveSession(conversation);

          if (result.success) {
            console.log(chalk.green(`\nAgent (${result.mode}) successfully completed the task.`));
          } else {
            console.log(chalk.red(`\nAgent (${result.mode}) failed to complete the task. Check logs for details.`));
          }

          // We append the agent conversation sequence to main history conceptually, 
          // or just keep it isolated. We'll leave `conversation` list mostly unchanged
          // so standard history remains simple unless we want to merge it.
          // For now, let the agent manage its own short-lived context per task.

        } catch (error) {
          console.error(chalk[errorColor](`Error: ${(error as Error).message}`));
          logger.logError((error as Error).message, 'REPL Error');
        }
      }

      // Continue the REPL loop
      replLoop();
    } catch (error) {
      console.error(chalk[errorColor](`REPL error: ${(error as Error).message}`));
      logger.logError((error as Error).message, 'REPL Error');
      process.exit(1);
    }
  }

  // Start the REPL loop
  await replLoop();
}
