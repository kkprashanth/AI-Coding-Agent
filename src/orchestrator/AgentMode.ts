import { BaseMode, ModeResult, ModeRunOptions } from './BaseMode';
import { AgentController } from '../agent/AgentController';
import { AgentEvents } from '../agent/types';

export class AgentMode extends BaseMode {
  public readonly name = 'agent';

  constructor(
    toolContext: BaseMode['toolContext'],
    eventBus: BaseMode['eventBus'],
    private readonly agentEvents: AgentEvents = {},
  ) {
    super(toolContext, eventBus);
  }

  public async run(goal: string, _options?: ModeRunOptions): Promise<ModeResult> {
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

