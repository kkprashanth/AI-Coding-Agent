export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'failed' | 'cancelled';

export interface TaskNode {
  id: string;
  description: string;
  dependencies: string[];
  status: TaskStatus;
  metadata?: Record<string, any>;
}

export interface TaskGraph {
  id: string;
  goal: string;
  nodes: TaskNode[];
}

export function getRootNodes(graph: TaskGraph): TaskNode[] {
  return graph.nodes.filter((n) => n.dependencies.length === 0);
}

export function getRunnableNodes(graph: TaskGraph): TaskNode[] {
  const completed = new Set(
    graph.nodes.filter((n) => n.status === 'completed').map((n) => n.id),
  );
  return graph.nodes.filter(
    (n) =>
      n.status === 'pending' &&
      n.dependencies.every((depId) => completed.has(depId)),
  );
}

export function isGraphCompleted(graph: TaskGraph): boolean {
  return graph.nodes.every((n) => n.status === 'completed');
}

