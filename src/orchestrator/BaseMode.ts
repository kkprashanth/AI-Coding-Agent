import { ToolContext } from '../types/tools';
import { EventBus } from '../events/EventBus';
import { AgentState } from '../agent/types';
import { TaskGraph } from '../planner/TaskGraph';

export interface ModeResult {
  success: boolean;
  state: AgentState;
  taskGraph?: TaskGraph | null;
  mode: string;
}

export interface ModeRunOptions {
  previousResult?: ModeResult;
}

export abstract class BaseMode {
  public abstract readonly name: string;

  constructor(
    protected readonly toolContext: ToolContext,
    protected readonly eventBus: EventBus,
  ) {}

  public abstract run(goal: string, options?: ModeRunOptions): Promise<ModeResult>;
}

