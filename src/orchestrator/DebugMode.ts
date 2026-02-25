import { AgentEvents } from '../agent/types';
import { AgentController } from '../agent/AgentController';
import { BaseMode, ModeResult, ModeRunOptions } from './BaseMode';

export class DebugMode extends BaseMode {
  public readonly name = 'debug';

  constructor(
    toolContext: BaseMode['toolContext'],
    eventBus: BaseMode['eventBus'],
    private readonly agentEvents: AgentEvents = {},
  ) {
    super(toolContext, eventBus);
  }

  public async run(goal: string, _options?: ModeRunOptions): Promise<ModeResult> {
    // For Phase C, DebugMode reuses AgentController but can be extended later
    // to focus on failed steps, logs, and targeted repair.
    this.eventBus.publish('planning', {
      goal,
      mode: this.name,
      reason: 'debug_request',
    });

    const controller = new AgentController(this.toolContext, this.agentEvents, this.eventBus);
    const result = await controller.executeTask(goal);

    return {
      success: result.success,
      state: result.state,
      taskGraph: (controller as any).loopState?.taskGraph ?? null,
      mode: this.name,
    };
  }
}

