import { v4 as uuidv4 } from 'uuid';
import { TaskGraph, TaskNode, TaskStatus } from './TaskGraph';

export class GraphPlanner {
  public static createInitialGraph(goal: string): TaskGraph {
    const nodes: TaskNode[] = [];

    const rootNode: TaskNode = {
      id: uuidv4(),
      description: goal,
      dependencies: [],
      status: 'pending',
      metadata: {
        kind: 'root',
      },
    };
    nodes.push(rootNode);

    const lower = goal.toLowerCase();

    // Heuristic multi-node decomposition:
    // - If tests are mentioned, add a RunTests node depending on root.
    if (/\btest\b|\btests\b|\bjest\b|\bvitest\b/.test(lower)) {
      nodes.push({
        id: uuidv4(),
        description: 'Run project tests',
        dependencies: [rootNode.id],
        status: 'pending',
        metadata: {
          kind: 'run_tests',
        },
      });
    }

    // If linting or quality is mentioned, add a LintProject node.
    if (/\blint\b|\beslint\b|\bquality\b/.test(lower)) {
      nodes.push({
        id: uuidv4(),
        description: 'Run project lint',
        dependencies: [rootNode.id],
        status: 'pending',
        metadata: {
          kind: 'lint_project',
        },
      });
    }

    // If build/deploy is mentioned, add a build node after root (and tests if present).
    if (/\bbuild\b|\bdeploy\b|\bcompile\b/.test(lower)) {
      const deps = nodes.map((n) => n.id); // depend on all previous nodes
      nodes.push({
        id: uuidv4(),
        description: 'Build project',
        dependencies: deps,
        status: 'pending',
        metadata: {
          kind: 'build_project',
        },
      });
    }

    return {
      id: uuidv4(),
      goal,
      nodes,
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

