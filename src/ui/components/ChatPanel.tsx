import React, { useState, useEffect, useRef } from 'react';
import { Send, Bot, User } from 'lucide-react';
import { DiffPreview } from './DiffPreview';

interface ChatMessage {
    role: 'user' | 'agent';
    content: string;
}

interface ChatPanelProps {
    rootPath?: string;
}

export function ChatPanel({ rootPath }: ChatPanelProps) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [input, setInput] = useState('');
    const [running, setRunning] = useState(false);
    const [currentAction, setCurrentAction] = useState('thinking...');
    const [pendingDiff, setPendingDiff] = useState<any | null>(null);
    const bottomRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        // Scroll to bottom when messages update
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    useEffect(() => {
        // We will no longer push verbose logs directly to the chat panel.
        window.agent.onLog((msg) => {
            console.log(`[AGENT LOG] ${msg}`);
            if (msg.startsWith('Starting')) setCurrentAction('thinking...');
        });
        window.agent.onStepStart((step) => {
            console.log(`[AGENT ACTION] ${step.type} - ${step.content}`);
            if (step.type === 'action') {
                setCurrentAction(`running ${step.toolCall?.name || 'tool'}...`);
            } else if (step.type === 'thought') {
                setCurrentAction('processing context...');
            }
        });
        window.agent.onStepComplete((step) => {
            console.log(`[AGENT RESULT]`, step.toolResult);
        });
        window.agent.onError((err) => {
            console.error(`[AGENT ERROR]`, err);
            // We still want to intercept missing API keys deeply
            if (err.includes('No Chat Model selected') || err.includes('Ollama Embedding Model is not configured')) {
                document.dispatchEvent(new Event('open-settings'));
            }
        });

        if (window.agent.onPatchPreview) {
            window.agent.onPatchPreview((payload: any) => {
                setPendingDiff(payload);
            });
        }
    }, []);

    const handleSend = async () => {
        if (!input.trim() || running) return;

        setRunning(true);
        setMessages(prev => [...prev, { role: 'user', content: input }]);
        const currentInput = input;
        setInput('');

        try {
            setCurrentAction('starting agent...');
            const result = await window.agent.runTask({
                input: currentInput,
                cwd: rootPath
            });

            const steps = result.state?.stepsCompleted || [];

            if (!result.success) {
                // Task failed due to an error, extract the fatal error trace
                const errorSteps = steps.filter((s: any) => s.type === 'error');
                const lastError = errorSteps[errorSteps.length - 1]?.content || result.state?.errorsEncountered?.[result.state?.errorsEncountered?.length - 1]?.message || "Task failed due to an unknown backend error.";

                setMessages(prev => [...prev, {
                    role: 'agent',
                    content: `[FATAL ERROR] ${lastError}`
                }]);
                return;
            }

            // Extract the final thought from the agent's completed steps
            const thoughtSteps = steps.filter((s: any) => s.type === 'thought');
            const finalThought = thoughtSteps[thoughtSteps.length - 1]?.content || "Task completed successfully.";

            // Clean up internal system tokens before showing to the user
            const cleanMessage = finalThought.replace('TASK_COMPLETED', '').trim();

            setMessages(prev => [...prev, {
                role: 'agent',
                content: cleanMessage
            }]);
        } catch (e: any) {
            const errorMsg = e.message || e;
            setMessages(prev => [...prev, { role: 'agent', content: `[FATAL ERROR] ${errorMsg}` }]);
            if (errorMsg.includes('No Chat Model selected') || errorMsg.includes('Ollama Embedding Model is not configured')) {
                document.dispatchEvent(new Event('open-settings'));
            }
        } finally {
            setRunning(false);
        }
    };

    return (
        <div style={{ width: 350, background: '#252526', borderLeft: '1px solid #333', display: 'flex', flexDirection: 'column', height: '100%' }}>
            <div style={{ padding: '10px 15px', textTransform: 'uppercase', fontSize: '11px', letterSpacing: '1px', color: '#888', fontWeight: 'bold', borderBottom: '1px solid #333' }}>
                AI Agent
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: 15, display: 'flex', flexDirection: 'column', gap: 15 }}>
                {messages.length === 0 && (
                    <div style={{ color: '#888', fontSize: 13, textAlign: 'center', marginTop: 20 }}>
                        <Bot size={32} style={{ marginBottom: 10, opacity: 0.5 }} />
                        <p>I am your local AI agent.</p>
                        <p>Ask me to create features or edit code!</p>
                    </div>
                )}

                {messages.map((msg, idx) => (
                    <div key={idx} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                        <div style={{ marginTop: 2 }}>
                            {msg.role === 'user' ? <User size={16} color="#4fc1ff" /> : <Bot size={16} color="#c586c0" />}
                        </div>
                        <div style={{
                            background: msg.role === 'user' ? '#1e1e1e' : 'transparent',
                            padding: msg.role === 'user' ? '8px 12px' : '0 0',
                            borderRadius: 6,
                            color: '#d4d4d4',
                            fontSize: 13,
                            lineHeight: 1.5,
                            wordBreak: 'break-word',
                            flex: 1
                        }}>
                            {msg.content}
                        </div>
                    </div>
                ))}

                {running && !pendingDiff && (
                    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                        <div style={{ marginTop: 2 }}>
                            <Bot size={16} color="#c586c0" />
                        </div>
                        <div style={{ color: '#888', fontSize: 13, fontStyle: 'italic', padding: '0px 0' }}>
                            {currentAction}
                        </div>
                    </div>
                )}

                {pendingDiff && (
                    <DiffPreview
                        payload={pendingDiff}
                        onApprove={(patchId) => {
                            window.agent.approvePatch(patchId);
                            setPendingDiff(null);
                        }}
                        onReject={(patchId) => {
                            window.agent.rejectPatch(patchId);
                            setPendingDiff(null);
                        }}
                    />
                )}

                <div ref={bottomRef} />
            </div>

            <div style={{ padding: 15, borderTop: '1px solid #333' }}>
                <div style={{ position: 'relative' }}>
                    <textarea
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                                e.preventDefault();
                                handleSend();
                            }
                        }}
                        placeholder="Ask AI to do something..."
                        style={{
                            width: '100%',
                            background: '#3c3c3c',
                            border: '1px solid #555',
                            borderRadius: 4,
                            padding: '8px 36px 8px 8px',
                            color: '#d4d4d4',
                            minHeight: 60,
                            resize: 'none',
                            fontFamily: 'inherit',
                            fontSize: 13
                        }}
                        disabled={running}
                    />
                    <button
                        onClick={handleSend}
                        disabled={running || !input.trim()}
                        style={{
                            position: 'absolute',
                            right: 8,
                            bottom: 12,
                            background: 'transparent',
                            border: 'none',
                            color: running || !input.trim() ? '#666' : '#4fc1ff',
                            cursor: running || !input.trim() ? 'default' : 'pointer'
                        }}
                    >
                        <Send size={16} />
                    </button>
                </div>
            </div>
        </div>
    );
}
