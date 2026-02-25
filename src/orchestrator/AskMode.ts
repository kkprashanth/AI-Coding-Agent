import { v4 as uuidv4 } from 'uuid';
import { BaseMode, ModeResult, ModeRunOptions } from './BaseMode';
import { loadSystemPrompt } from '../config/systemPrompt';
import { queryAI } from '../api/ai';
import { AgentState, AgentStep } from '../agent/types';
import { Message } from '../types/messages';

export class AskMode extends BaseMode {
  public readonly name = 'ask';

  public async run(goal: string, _options?: ModeRunOptions): Promise<ModeResult> {
    const systemMessage = loadSystemPrompt(this.toolContext.cwd);
    const userMessage: Message = {
      role: 'user',
      content: `User question: ${goal}\n\nAnswer concisely. Do not call tools. End with 'TASK_COMPLETED'.`,
    };

    const response = await queryAI([systemMessage, userMessage]);

    const step: AgentStep = {
      id: uuidv4(),
      timestamp: Date.now(),
      type: 'thought',
      content: response.text,
    };

    const state: AgentState = {
      goal,
      status: 'success',
      stepsCompleted: [step],
      errorsEncountered: [],
    };

    this.eventBus.publish('thinking', {
      text: response.text,
      stepCount: 1,
    });

    this.eventBus.publish('task_complete', {
      success: true,
      state,
    });

    return {
      success: true,
      state,
      taskGraph: null,
      mode: this.name,
    };
  }
}

