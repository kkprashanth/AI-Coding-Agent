import { ToolContext } from '../types/tools';
import { EventBus } from '../events/EventBus';
import { AgentEvents } from '../agent/types';
import { BaseMode, ModeResult, ModeRunOptions } from './BaseMode';
import { SessionMemory, ProjectType } from '../agent/memory';
import { getEditorState } from '../context/EditorStateStore';
import * as fs from 'fs';
import * as path from 'path';
import { AskMode } from './AskMode';
import { PlanMode } from './PlanMode';
import { AgentMode } from './AgentMode';
import { DebugMode } from './DebugMode';

export interface RouterRunOptions extends ModeRunOptions {}

export class ModeRouter {
  private readonly askMode: AskMode;
  private readonly planMode: PlanMode;
  private readonly agentMode: AgentMode;
  private readonly debugMode: DebugMode;

  constructor(
    private readonly toolContext: ToolContext,
    private readonly eventBus: EventBus = new EventBus(),
    private readonly agentEvents: AgentEvents = {},
  ) {
    this.askMode = new AskMode(toolContext, eventBus);
    this.planMode = new PlanMode(toolContext, eventBus);
    this.agentMode = new AgentMode(toolContext, eventBus, agentEvents);
    this.debugMode = new DebugMode(toolContext, eventBus, agentEvents);
  }

  private detectProjectType(cwd: string): ProjectType {
    try {
      const pkgPath = path.join(cwd, 'package.json');
      if (!fs.existsSync(pkgPath)) return 'unknown';
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (deps.next) return 'nextjs';
      if (deps.react || deps['react-dom']) return 'react';
      if (deps.express || deps['@nestjs/core']) return 'node';
    } catch {
      // ignore
    }
    return 'unknown';
  }

  private isQuestion(input: string): boolean {
    const trimmed = input.trim();
    return trimmed.endsWith('?');
  }

  private chooseMode(
    input: string,
    previousResult?: ModeResult,
  ): BaseMode {
    const lower = input.toLowerCase();

    // If user explicitly asks to debug or fix something, prefer DebugMode.
    if (/\b(debug|fix|repair|trace)\b/.test(lower) || lower.startsWith('debug:')) {
      return this.debugMode;
    }

    // If previous run failed and user is asking to "debug" or "why", go to DebugMode.
    if (
      previousResult &&
      !previousResult.success &&
      (/\bwhy\b/.test(lower) || /\bdebug\b/.test(lower))
    ) {
      return this.debugMode;
    }

    // If user explicitly asks for a plan, or starts with "plan:", choose PlanMode.
    if (lower.startsWith('plan:') || /\bplan\b/.test(lower)) {
      return this.planMode;
    }

    // Pure question with no obvious imperative verbs -> AskMode.
    if (this.isQuestion(input) && !/\b(build|create|implement|refactor|scaffold)\b/.test(lower)) {
      return this.askMode;
    }

    // Default to autonomous AgentMode.
    return this.agentMode;
  }

  public async run(input: string, options?: RouterRunOptions): Promise<ModeResult> {
    const previous = options?.previousResult;
    let mode = this.chooseMode(input, previous);

    // Automatic Agent -> Debug switching on previous Agent failures.
    if (
      previous &&
      previous.mode === 'agent' &&
      !previous.success
    ) {
      const state = previous.state;
      const hadErrors = !!state.errorsEncountered?.length;
      const lastOutput = state.lastToolOutput || '';
      const failureLooksLikeTestsOrBuild = /test|jest|vitest|mocha|karma|build|webpack|vite/i.test(
        lastOutput,
      );

      if ((hadErrors || failureLooksLikeTestsOrBuild) && mode !== this.debugMode) {
        this.eventBus.publish('mode_switched', {
          from: previous.mode,
          to: this.debugMode.name,
          reason: 'previous_agent_failure',
        });
        mode = this.debugMode;
      }
    }

    this.eventBus.publish('planning', {
      goal: input,
      selectedMode: mode.name,
    });

    const result = await mode.run(input, { previousResult: previous });

    // Update persistent SessionState with open files, cursor positions, and project type.
    const editorState = getEditorState();
    const projectType = this.detectProjectType(this.toolContext.cwd);
    SessionMemory.updateSessionState({
      openFiles: editorState.openFiles,
      // For now we do not have cross-process cursor updates; keep whatever is persisted already.
      projectType,
    });

    return result;
  }
}

