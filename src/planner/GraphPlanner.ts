import { v4 as uuidv4 } from 'uuid';
import { TaskGraph, TaskNode, TaskStatus } from './TaskGraph';

/**
 * Simple graph planner for Phase B.
 * Currently creates a single-node graph that represents the full goal.
 * Future phases can expand this into true multi-node decomposition.
 */
export class GraphPlanner {
  public static createInitialGraph(goal: string): TaskGraph {
    const rootNode: TaskNode = {
      id: uuidv4(),
      description: goal,
      dependencies: [],
      status: 'pending',
      metadata: {
        kind: 'root',
      },
    };

    return {
      id: uuidv4(),
      goal,
      nodes: [rootNode],
    };
  }

  public static updateNodeStatus(
    graph: TaskGraph,
    nodeId: string,
    status: TaskStatus,
  ): TaskGraph {
    return {
      ...graph,
      nodes: graph.nodes.map((n) =>
        n.id === nodeId
          ? {
              ...n,
              status,
            }
          : n,
      ),
    };
  }
}

