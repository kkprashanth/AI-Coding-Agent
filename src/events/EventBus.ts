export type AgentEventType =
  | 'thinking'
  | 'planning'
  | 'planning_started'
  | 'node_started'
  | 'node_completed'
  | 'node_failed'
  | 'graph_completed'
  | 'tool_call'
  | 'tool_output'
  | 'diff_generated'
  | 'error_detected'
  | 'retrying'
  | 'task_complete'
  | 'mode_switched'
  | 'strategy_changed'
  | 'patch_reverted'
  | 'patch_approved'
  | 'patch_rejected'
  | 'patch_applied';

export interface AgentEvent<TPayload = any> {
  type: AgentEventType;
  timestamp: number;
  payload: TPayload;
}

export type AgentEventListener<TPayload = any> = (event: AgentEvent<TPayload>) => void;

/**
 * Simple in-process event bus for agent orchestration.
 * Modes, tools, and UI bridges can subscribe to a shared stream
 * of structured agent events.
 */
export class EventBus {
  private listeners: Map<AgentEventType, Set<AgentEventListener>> = new Map();

  public subscribe<TPayload = any>(
    type: AgentEventType,
    listener: AgentEventListener<TPayload>,
  ): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    const set = this.listeners.get(type)!;
    set.add(listener as AgentEventListener);

    return () => {
      set.delete(listener as AgentEventListener);
    };
  }

  public publish<TPayload = any>(type: AgentEventType, payload: TPayload): void {
    const event: AgentEvent<TPayload> = {
      type,
      timestamp: Date.now(),
      payload,
    };

    const set = this.listeners.get(type);
    if (!set || set.size === 0) return;

    for (const listener of set) {
      try {
        listener(event);
      } catch {
        // Listeners should not be able to break the bus.
      }
    }
  }
}

