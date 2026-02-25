import { BaseMode, ModeResult, ModeRunOptions } from './BaseMode';
import { GraphPlanner } from '../planner/GraphPlanner';
import { AgentState, AgentStep } from '../agent/types';
import { v4 as uuidv4 } from 'uuid';

export class PlanMode extends BaseMode {
  public readonly name = 'plan';

  public async run(goal: string, _options?: ModeRunOptions): Promise<ModeResult> {
    const taskGraph = GraphPlanner.createInitialGraph(goal);

    this.eventBus.publish('planning', {
      goal,
      taskGraph,
    });

    const planningStep: AgentStep = {
      id: uuidv4(),
      timestamp: Date.now(),
      type: 'thought',
      content: `Planned task graph with ${taskGraph.nodes.length} node(s) for goal: ${goal}`,
    };

    const state: AgentState = {
      goal,
      status: 'success',
      stepsCompleted: [planningStep],
      errorsEncountered: [],
      metadata: {
        taskGraph,
      },
    };

    return {
      success: true,
      state,
      taskGraph,
      mode: this.name,
    };
  }
}

