/**
 * AgentController handles the autonomous loop for achieving a user goal.
 * Runs in Hybrid Mode: It injects RAG Vector embeddings on the first pass, 
 * then executes an autonomous tool-calling loop.
 */

import { v4 as uuidv4 } from 'uuid';
import { AgentState, AgentEvents, AgentStep } from './types';
import { queryAI } from '../api/ai';
import { executeTool } from '../tools';
import { ToolContext } from '../types/tools';
import { Message } from '../types/messages';
import { loadSystemPrompt } from '../config/systemPrompt';
import { performSemanticSearch } from '../tools/semantic-search';
import * as fs from 'fs';
import * as path from 'path';
import { EventBus } from '../events/EventBus';
import { TaskGraph } from '../planner/TaskGraph';
import { GraphPlanner } from '../planner/GraphPlanner';
import { AdvancedContextEngine, EditorLocation } from '../context/AdvancedContextEngine';

export class AgentController {
    private state: AgentState;
    private events: AgentEvents;
    private toolContext: ToolContext;
    private conversation: Message[] = [];
    private maxRetries = 3;
    private currentRetries = 0;
    private eventBus: EventBus;
    private loopState: {
        stepCount: number;
        maxSteps: number;
        taskGraph: TaskGraph | null;
    };
    private contextEngine: AdvancedContextEngine;

    constructor(
        toolContext: ToolContext,
        events: AgentEvents = {},
        eventBus?: EventBus,
        contextEngine?: AdvancedContextEngine,
    ) {
        this.toolContext = toolContext;
        this.events = events;
        this.eventBus = eventBus || new EventBus();
        this.contextEngine =
            contextEngine || new AdvancedContextEngine(this.toolContext.cwd, this.toolContext.logger);
        this.state = {
            goal: '',
            status: 'idle',
            stepsCompleted: [],
            errorsEncountered: [],
        };
        this.loopState = {
            stepCount: 0,
            maxSteps: 15,
            taskGraph: null,
        };
    }

    public setOpenEditors(openEditors: EditorLocation[]) {
        this.contextEngine.setOpenEditors(openEditors);
    }

    public getState(): AgentState {
        return { ...this.state };
    }

    private log(message: string) {
        if (this.events.onLog) {
            this.events.onLog(message);
        }
    }

    private addStep(type: AgentStep['type'], content: string, partial?: Partial<AgentStep>) {
        const step: AgentStep = {
            id: uuidv4(),
            timestamp: Date.now(),
            type,
            content,
            ...partial,
        };
        this.state.stepsCompleted.push(step);
        if (this.events.onStepStart) {
            this.events.onStepStart(step);
        }
        return step;
    }

    private updateStep(stepId: string, updates: Partial<AgentStep>) {
        const step = this.state.stepsCompleted.find((s) => s.id === stepId);
        if (step) {
            Object.assign(step, updates);
            if (this.events.onStepComplete) {
                this.events.onStepComplete(step);
            }
        }
    }

    private async buildRagContext(goal: string): Promise<string> {
        if (!this.toolContext.cwd) {
            return '';
        }

        try {
            // Pre-scan: only perform RAG if there are actually files in the directory.
            // If the directory is effectively empty, skip RAG/context building entirely
            // and let the agent rely on the system prompt + user goal.
            const files = fs.readdirSync(this.toolContext.cwd);
            if (files.length === 0 || (files.length === 1 && files[0] === '.forq')) {
                this.log('Directory is empty. Skipping semantic search and RAG context.');
                return '';
            }

            this.log('Performing Semantic Search across workspace...');
            // Grab the top 5 semantic snippets
            const results = await performSemanticSearch(goal, this.toolContext.cwd, this.toolContext.cwd, 5, this.toolContext.logger);

            if (!results || results.length === 0) {
                return '[Context: No relevant code context found. If you are starting a new project in an empty folder, use bootstrapProject immediately. Do not attempt to search further.]';
            }

            let contextStr = '[Context: RAG Embeddings Returned the Following Files]\n\n';
            for (const result of results) {
                contextStr += `--- File: ${result.filePath} (Similarity: ${(result.similarity * 100).toFixed(1)}%) ---\n`;
                contextStr += `\`\`\`\n${result.snippet}\n\`\`\`\n\n`;
            }
            return contextStr;
        } catch (error) {
            this.log(`Failed to perform semantic search: ${(error as Error).message}`);
            return 'Error retrieving context.';
        }
    }

    private async formatAgentPrompt(goal: string): Promise<Message[]> {
        const systemMessage = loadSystemPrompt(this.toolContext.cwd);

        // Build advanced context block (semantic + open files + recents + pinned)
        let contextBlock = '';
        if (this.toolContext.cwd) {
            this.log(`Gathering context for directory: ${this.toolContext.cwd}`);
            // Empty directory: context engine returns '' and we proceed directly to tool-based execution.
            contextBlock = await this.contextEngine.buildInitialContext(goal, { includeSemantic: true });
        }

        const userContent = this.toolContext.cwd
            ? `${contextBlock}\nYour goal is: ${goal}\n\nPlease execute tools step-by-step until the goal is fully achieved. You MUST wait for the tool output after each tool call.\nWhen you are completely done answering, or executing tools, respond with 'TASK_COMPLETED'.`
            : `User Input: ${goal}\n\nPlease respond to the user based on your knowledge, and output 'TASK_COMPLETED' at the end of your message.`;

        return [
            systemMessage,
            {
                role: 'user',
                content: userContent,
            },
        ];
    }

    /**
     * Starts the autonomous task execution loop with Hybrid RAG initialization
     */
    public async executeTask(goal: string): Promise<{ success: boolean; state: AgentState }> {
        this.state.goal = goal;
        this.state.status = 'running';
        this.currentRetries = 0;
        this.loopState.stepCount = 0;
        // Initialize a simple task graph for this goal (Phase B).
        const graph = GraphPlanner.createInitialGraph(goal);
        this.loopState.taskGraph = graph;
        this.eventBus.publish('planning', {
            goal,
            taskGraph: graph,
        });

        this.log(`Starting execution for goal: ${goal}`);

        try {
            let isDone = false;

            const contextStep = this.addStep('action', 'Scanning codebase for relevant context...', {});
            this.conversation = await this.formatAgentPrompt(goal);
            this.updateStep(contextStep.id, {});

            // Main autonomous loop
            while (!isDone && this.state.status === 'running') {
                this.loopState.stepCount++;
                if (this.loopState.stepCount > this.loopState.maxSteps) {
                    this.log('Max iterations exceeded. Agent seems stuck in a loop.');
                    this.state.errorsEncountered.push(new Error("Agent exceeded maximum allowed steps."));
                    this.state.status = 'failed';
                    this.eventBus.publish('error_detected', {
                        reason: 'max_steps_exceeded',
                        stepCount: this.loopState.stepCount,
                        maxSteps: this.loopState.maxSteps,
                    });
                    break;
                }

                const response = await queryAI(this.conversation);
                // console.log("[DEBUG] queryAI Response:", JSON.stringify(response, null, 2));
                require('fs').writeFileSync('debug-response.json', JSON.stringify({
                    conversation: this.conversation,
                    response: response
                }, null, 2));

                // Add AI response to conversation
                const assistantContent: any[] = [];
                if (response.text) assistantContent.push({ type: 'text', text: response.text });
                if (response.toolCalls && response.toolCalls.length > 0) {
                    for (const tc of response.toolCalls) {
                        this.eventBus.publish('tool_call', {
                            toolName: tc.name,
                            parameters: tc.parameters,
                        });
                        assistantContent.push({
                            type: 'tool_use',
                            id: tc.id || tc.name,
                            name: tc.name,
                            input: tc.parameters
                        });
                    }
                }

                this.conversation.push({
                    role: 'assistant',
                    content: assistantContent.length > 0 ? assistantContent : response.text,
                });

                if (response.stopReason === 'error') {
                    this.log('Agent encountered a fatal API error.');
                    this.state.errorsEncountered.push(new Error(response.text));
                    this.state.status = 'failed';
                    isDone = true;
                    this.eventBus.publish('error_detected', {
                        reason: 'api_error',
                        message: response.text,
                    });
                    // Ensure the error gets piped to the UI if present
                    if (this.events.onError) {
                        this.events.onError(new Error(response.text));
                    }
                    break;
                }

                const thoughtStep = this.addStep('thought', response.text);
                this.updateStep(thoughtStep.id, {});
                if (response.text) {
                    this.eventBus.publish('thinking', {
                        text: response.text,
                        stepCount: this.loopState.stepCount,
                    });
                }

                if (response.text.includes('TASK_COMPLETED')) {
                    this.log('Agent reported task completion.');
                    isDone = true;
                    this.state.status = 'success';
                    // Mark all nodes in the task graph as completed in this simple Phase B implementation.
                    if (this.loopState.taskGraph) {
                        this.loopState.taskGraph = {
                            ...this.loopState.taskGraph,
                            nodes: this.loopState.taskGraph.nodes.map((n) => ({
                                ...n,
                                status: 'completed',
                            })),
                        };
                    }
                    this.eventBus.publish('task_complete', {
                        success: true,
                        state: this.state,
                        taskGraph: this.loopState.taskGraph,
                    });
                    break;
                }

                if (response.toolCalls && response.toolCalls.length > 0) {
                    // Execute one tool at a time logic usually, but here we execute all requested in this turn
                    for (const toolCall of response.toolCalls) {
                        const actionStep = this.addStep('action', `Executing tool: ${toolCall.name}`, { toolCall });

                        try {
                            const result = await executeTool(toolCall, this.toolContext);
                            this.state.lastToolOutput = JSON.stringify(result);

                            this.updateStep(actionStep.id, { toolResult: result });
                            this.addStep('observation', `Tool ${toolCall.name} returned successfully`);
                            this.eventBus.publish('tool_output', {
                                toolName: toolCall.name,
                                result,
                            });
                            // Feed tool execution into the context engine for dynamic context updates.
                            this.contextEngine.recordToolExecution(toolCall, result);

                            this.conversation.push({
                                role: 'user',
                                content: [
                                    {
                                        type: 'tool_result',
                                        tool_use_id: toolCall.id || toolCall.name,
                                        content: JSON.stringify(result.result || result.error || {}),
                                        is_error: !result.success
                                    }
                                ]
                            });

                            // If context engine has new guidance/updates, inject it as a lightweight context update.
                            const delta = await this.contextEngine.buildDeltaContextUpdate();
                            if (delta) {
                                this.conversation.push({ role: 'user', content: delta });
                            }

                        } catch (err) {
                            const error = err as Error;
                            this.state.errorsEncountered.push(error);
                            this.updateStep(actionStep.id, {
                                toolResult: { toolName: toolCall.name, success: false, error: error.message }
                            });
                            this.addStep('error', `Tool error: ${error.message}`);
                            this.eventBus.publish('error_detected', {
                                reason: 'tool_error',
                                toolName: toolCall.name,
                                message: error.message,
                            });
                            // Record error context (best-effort).
                            this.contextEngine.recordToolExecution(toolCall, {
                                toolName: toolCall.name,
                                success: false,
                                error: error.message,
                            });

                            this.conversation.push({
                                role: 'user',
                                content: [
                                    {
                                        type: 'tool_result',
                                        tool_use_id: toolCall.id || toolCall.name,
                                        content: JSON.stringify({ error: error.message }),
                                        is_error: true
                                    }
                                ]
                            });

                            const delta = await this.contextEngine.buildDeltaContextUpdate();
                            if (delta) {
                                this.conversation.push({ role: 'user', content: delta });
                            }

                            this.currentRetries++;
                            if (this.currentRetries > this.maxRetries) {
                                this.log('Max retries exceeded.');
                                this.state.status = 'failed';
                                isDone = true;
                                this.eventBus.publish('error_detected', {
                                    reason: 'max_retries_exceeded',
                                    toolName: toolCall.name,
                                    retries: this.currentRetries,
                                    maxRetries: this.maxRetries,
                                });
                                break;
                            }
                        }
                    }
                } else {
                    // No tools called, but task isn't marked completed contextually
                    this.log('No tool called. Asking agent to continue or finish.');
                    this.conversation.push({
                        role: 'user',
                        content: "You didn't call any tools. Please call a tool to make progress, or explicitly respond with 'TASK_COMPLETED' if the goal is achieved."
                    });
                }
            }
        } catch (err) {
            const error = err as Error;
            this.state.errorsEncountered.push(error);
            this.state.status = 'failed';
            this.addStep('error', `Fatal loop error: ${error.message}`);
            this.eventBus.publish('error_detected', {
                reason: 'fatal_loop_error',
                message: error.message,
            });
            if (this.events.onError) {
                this.events.onError(error);
            }
        }

        if (this.events.onTaskComplete) {
            this.events.onTaskComplete({ success: this.state.status === 'success', state: this.state });
        }

        return { success: this.state.status === 'success', state: this.state };
    }
}
