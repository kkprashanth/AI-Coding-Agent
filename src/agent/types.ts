/**
 * Types and interfaces for the Agent Controller
 */

import { ToolCall, ToolResult } from '../types/tools';

export interface AgentState {
    goal: string;
    status: 'idle' | 'running' | 'success' | 'failed';
    stepsCompleted: AgentStep[];
    errorsEncountered: Error[];
    lastToolOutput?: string;
    metadata?: Record<string, any>;
}

export interface AgentStep {
    id: string;
    timestamp: number;
    type: 'thought' | 'action' | 'observation' | 'error';
    content: string;
    toolCall?: ToolCall;
    toolResult?: ToolResult;
}

export interface AgentEvents {
    onLog?: (message: string) => void;
    onStepStart?: (step: AgentStep) => void;
    onStepComplete?: (step: AgentStep) => void;
    onError?: (error: Error) => void;
    onTaskComplete?: (result: { success: boolean; state: AgentState }) => void;
}
