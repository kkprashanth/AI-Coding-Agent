/**
 * AI API Integration
 * Handles interactions with OpenAI API
 */

import OpenAI from 'openai';
import * as dotenv from 'dotenv';
import { Message as ForqMessage } from '../types/messages';
import { ToolCall, ToolResult } from '../types/tools';
import { getToolsSchema } from '../tools';
import { logger } from '../utils/logger';

// Load dot env if needed
dotenv.config();

// Dummy config to satisfy IPC, will be ignored
export interface OllamaConfig {
  baseUrl: string;
  chatModel: string;
  embeddingModel: string;
}

export function getOllamaConfig(): OllamaConfig {
  return {
    baseUrl: '',
    chatModel: 'gpt-4o-mini',
    embeddingModel: 'text-embedding-3-small' // Use text-embedding-3-small as requested
  };
}

export function setOllamaConfig(config: OllamaConfig) {
  // Ignored for now since we are mapping away from Ollama
}

export interface AIOptions {
  model?: string;
  maxTokens?: number;
  temperature?: number;
}

const DEFAULT_AI_OPTIONS: AIOptions = {
  temperature: 0.1,
};

function getOpenAIClient() {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY not found in .env file");
  }
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
  });
}

function convertToOpenAIMessages(messages: ForqMessage[]): any[] {
  const result: any[] = [];

  for (const msg of messages) {
    if (msg.role === 'system') {
      result.push({ role: 'system', content: msg.content as string });
      continue;
    }

    if (msg.role === 'user' && msg.content && Array.isArray(msg.content)) {
      const toolResultBlock = msg.content.find(c => c.type === 'tool_result') as any;
      if (toolResultBlock) {
        result.push({
          role: 'tool',
          tool_call_id: toolResultBlock.tool_use_id,
          content: typeof toolResultBlock.content === 'string' ? toolResultBlock.content : JSON.stringify(toolResultBlock.content)
        });
        continue;
      }
    }

    if (msg.role === 'assistant' && msg.content && Array.isArray(msg.content)) {
      let content = '';
      const tool_calls: any[] = [];
      for (const block of msg.content) {
        if (block.type === 'text') {
          content += block.text + '\n';
        } else if (block.type === 'tool_use') {
          tool_calls.push({
            id: block.id || block.name,
            type: 'function',
            function: {
              name: block.name,
              arguments: typeof block.input === 'string' ? block.input : JSON.stringify(block.input || {})
            }
          });
        }
      }
      result.push({
        role: 'assistant',
        content: content.trim() || null,
        tool_calls: tool_calls.length > 0 ? tool_calls : undefined
      });
      continue;
    }

    let textContent = '';
    if (typeof msg.content === 'string') {
      textContent = msg.content;
    } else if (Array.isArray(msg.content)) {
      textContent = msg.content.filter((c: any) => c.type === 'text').map((c: any) => c.text).join('\n');
    }
    if (textContent) {
      result.push({ role: msg.role, content: textContent });
    }
  }
  return result;
}

function convertToOpenAITools(toolsSchema: Record<string, any>[]): any[] {
  if (toolsSchema.length === 0) return [];
  return toolsSchema.map(tool => ({
    type: 'function',
    function: {
      name: tool.function.name,
      description: tool.function.description,
      parameters: tool.function.parameters
    }
  }));
}

export interface AIResponse {
  text: string;
  toolCalls: ToolCall[];
  stopReason: string | null;
  toolUseId?: string;
  metadata?: Record<string, any>;
}

export async function queryAI(messages: ForqMessage[], options?: AIOptions): Promise<AIResponse> {
  try {
    const openaiMessages = convertToOpenAIMessages(messages);
    const tools = convertToOpenAITools(getToolsSchema());
    const mergedOptions = { ...DEFAULT_AI_OPTIONS, ...options };

    // User requested 'GPT-5 Mini', using nearest model available (gpt-4o-mini)
    const model = 'gpt-4o-mini';

    const response = await getOpenAIClient().chat.completions.create({
      model: model,
      messages: openaiMessages,
      tools: tools.length > 0 ? tools : undefined,
      tool_choice: tools.length > 0 ? 'auto' : undefined,
      temperature: mergedOptions.temperature,
      max_tokens: mergedOptions.maxTokens
    });

    const choice = response.choices[0];
    let responseText = choice.message.content || '';
    const toolCalls: ToolCall[] = [];

    if (choice.message.tool_calls) {
      for (const tcRaw of choice.message.tool_calls) {
        const tc = tcRaw as any;
        if (tc.type === 'function') {
          toolCalls.push({
            id: tc.id,
            name: tc.function.name,
            parameters: JSON.parse(tc.function.arguments || '{}')
          });
        }
      }
    }

    let stopReason: string = choice.finish_reason || 'stop';
    if (toolCalls.length > 0) stopReason = 'tool_use';

    return {
      text: responseText,
      toolCalls,
      stopReason,
      toolUseId: choice.message.tool_calls?.[0]?.id || (toolCalls.length > 0 ? toolCalls[0].name : undefined)
    };

  } catch (error) {
    logger.logError(error as Error, 'OpenAI API Error');
    return {
      text: `Error communicating with OpenAI: ${(error as Error).message}`,
      toolCalls: [],
      stopReason: 'error'
    };
  }
}

export async function streamAI(
  messages: ForqMessage[],
  onChunk: (text: string) => void,
  onComplete?: (response: AIResponse) => Promise<void> | void,
  options?: AIOptions
): Promise<AIResponse> {
  try {
    const openaiMessages = convertToOpenAIMessages(messages);
    const tools = convertToOpenAITools(getToolsSchema());
    const mergedOptions = { ...DEFAULT_AI_OPTIONS, ...options };

    // User requested 'GPT-5 Mini', using nearest model available (gpt-4o-mini)
    const model = 'gpt-4o-mini';

    const stream = await getOpenAIClient().chat.completions.create({
      model: model,
      messages: openaiMessages,
      tools: tools.length > 0 ? tools : undefined,
      tool_choice: tools.length > 0 ? 'auto' : undefined,
      temperature: mergedOptions.temperature,
      max_tokens: mergedOptions.maxTokens,
      stream: true
    });

    let fullText = '';
    let toolCallsRaw: any = {};
    let stopReason: string = 'stop';

    for await (const chunk of stream) {
      const choice = chunk.choices[0];
      if (!choice) continue;

      if (choice.delta?.content) {
        onChunk(choice.delta.content);
        fullText += choice.delta.content;
      }

      if (choice.delta?.tool_calls) {
        for (const tcRaw of choice.delta.tool_calls) {
          const tc = tcRaw as any;
          const idx = tc.index;
          if (!toolCallsRaw[idx]) {
            toolCallsRaw[idx] = { id: tc.id || '', name: tc.function?.name || '', arguments: '' };
          } else {
            if (tc.function?.name) toolCallsRaw[idx].name += tc.function.name;
          }
          if (tc.function?.arguments) {
            toolCallsRaw[idx].arguments += tc.function.arguments;
          }
        }
      }

      if (choice.finish_reason) stopReason = choice.finish_reason;
    }

    const toolCalls: ToolCall[] = [];
    let firstToolId: string | undefined;
    for (const idx in toolCallsRaw) {
      const raw = toolCallsRaw[idx];
      if (!firstToolId) firstToolId = raw.id;
      if (raw.name) {
        try {
          toolCalls.push({
            id: raw.id,
            name: raw.name,
            parameters: raw.arguments ? JSON.parse(raw.arguments) : {}
          });
        } catch (e) {
          logger.logError(e as Error, `Failed to parse tool arguments for ${raw.name}`);
        }
      }
    }

    if (toolCalls.length > 0) stopReason = 'tool_use';

    const resp: AIResponse = {
      text: fullText,
      toolCalls,
      stopReason,
      toolUseId: firstToolId || (toolCalls.length > 0 ? toolCalls[0].name : undefined)
    };

    if (onComplete) await onComplete(resp);
    return resp;
  } catch (error) {
    logger.logError(error as Error, 'OpenAI Streaming Error');
    onChunk(`Error streaming from OpenAI: ${(error as Error).message}`);
    const errResp: AIResponse = { text: `Error: ${(error as Error).message}`, toolCalls: [], stopReason: 'error' };
    if (onComplete) await onComplete(errResp);
    return errResp;
  }
}

export async function sendToolResultToAI(
  messages: ForqMessage[],
  toolResult: ToolResult,
  toolUseId: string,
  options?: AIOptions
): Promise<AIResponse> {
  try {
    if (!toolResult.success && toolResult.error?.includes('Permission denied')) {
      return { text: `Tool execution stopped due to permission denied: ${toolResult.error}`, toolCalls: [], stopReason: 'permission_denied' };
    }

    const messagesCopy = [...messages];
    messagesCopy.push({
      role: 'user',
      content: [{
        type: 'tool_result',
        tool_use_id: toolUseId || toolResult.toolName,
        content: toolResult.error ? JSON.stringify({ error: toolResult.error }) : JSON.stringify(toolResult.result || {}),
        ...(toolResult.error ? { is_error: true } : {})
      }]
    });

    const validMessages = messagesCopy.filter(msg => msg.content || msg.role === 'system');

    return await streamAI(validMessages, () => { }, undefined, options);
  } catch (error) {
    return { text: `Error sending tool result: ${(error as Error).message}`, toolCalls: [], stopReason: 'error' };
  }
}
