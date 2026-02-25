import { ToolContext } from '../types/tools';
import { EventBus } from '../events/EventBus';
import { AgentEvents } from '../agent/types';
import { BaseMode, ModeResult, ModeRunOptions } from './BaseMode';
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
    const mode = this.chooseMode(input, previous);

    this.eventBus.publish('planning', {
      goal: input,
      selectedMode: mode.name,
    });

    const result = await mode.run(input, { previousResult: previous });
    return result;
  }
}

