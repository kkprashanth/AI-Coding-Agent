import React, { useState, useEffect } from 'react';
import { Settings, X, Server, BrainCircuit, Check, RefreshCw } from 'lucide-react';

interface SettingsModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
    const [baseUrl, setBaseUrl] = useState('http://127.0.0.1:11434');
    const [chatModel, setChatModel] = useState('');
    const [embeddingModel, setEmbeddingModel] = useState('');
    const [availableModels, setAvailableModels] = useState<string[]>([]);

    const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
    const [loadingModels, setLoadingModels] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        if (isOpen) {
            const loadConfig = async () => {
                try {
                    let hostUrl = 'http://127.0.0.1:11434';
                    const ai = (window as any).ai;
                    if (ai) {
                        const config = await ai.getOllamaConfig();
                        if (config) {
                            if (config.baseUrl) {
                                setBaseUrl(config.baseUrl);
                                hostUrl = config.baseUrl;
                            }
                            if (config.chatModel) setChatModel(config.chatModel);
                            if (config.embeddingModel) setEmbeddingModel(config.embeddingModel);
                        }
                    }
                    await fetchModels(hostUrl);
                } catch (e) {
                    // Start fetching early if config loads weirdly
                    fetchModels(baseUrl);
                }
            };
            loadConfig();
            setStatus('idle');
            setErrorMsg('');
        }
    }, [isOpen]);

    const fetchModels = async (host: string) => {
        setLoadingModels(true);
        setErrorMsg('');
        try {
            const url = new URL('/api/tags', host).toString();
            const res = await fetch(url);
            if (!res.ok) throw new Error('Failed to fetch models');
            const data = await res.json();
            const models = data.models?.map((m: any) => m.name) || [];
            setAvailableModels(models);
        } catch (e: any) {
            console.error("Failed to fetch Ollama models:", e);
            setErrorMsg('Could not connect to Ollama. Make sure it is running.');
            setAvailableModels([]);
        } finally {
            setLoadingModels(false);
        }
    };

    if (!isOpen) return null;

    const handleRefreshModels = () => {
        fetchModels(baseUrl);
    };

    const handleSave = async () => {
        if (!chatModel || !embeddingModel) {
            setStatus('error');
            setErrorMsg('You must select both a Chat Model and an Embedding Model.');
            return;
        }

        setStatus('saving');
        try {
            const ai = (window as any).ai;
            if (ai) {
                await ai.setOllamaConfig({
                    baseUrl,
                    chatModel,
                    embeddingModel
                });

                setStatus('saved');
                setTimeout(() => {
                    setStatus('idle');
                    onClose();
                }, 1000);
            }
        } catch (e: any) {
            setStatus('error');
            setErrorMsg(e.message || 'Failed to save configuration');
        }
    };

    return (
        <div style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            backdropFilter: 'blur(2px)'
        }}>
            <div style={{
                background: '#252526',
                border: '1px solid #454545',
                borderRadius: 8,
                width: 450,
                boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden'
            }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '16px 20px',
                    borderBottom: '1px solid #333'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#e0e0e0', fontWeight: 'bold' }}>
                        <Settings size={18} />
                        <span>Ollama Local AI Settings</span>
                    </div>
                    <button
                        onClick={onClose}
                        style={{ background: 'transparent', border: 'none', color: '#888', cursor: 'pointer' }}
                    >
                        <X size={18} />
                    </button>
                </div>

                <div style={{ padding: 20 }}>

                    {/* Host URL */}
                    <div style={{ marginBottom: 20 }}>
                        <label style={{ display: 'block', marginBottom: 8, color: '#ccc', fontSize: 13 }}>
                            Ollama Host URL
                        </label>
                        <div style={{ display: 'flex', gap: 10 }}>
                            <div style={{ flex: 1, display: 'flex', alignItems: 'center', background: '#3c3c3c', border: '1px solid #555', borderRadius: 4, padding: '0 10px' }}>
                                <Server size={16} color="#888" />
                                <input
                                    type="text"
                                    value={baseUrl}
                                    onChange={(e) => setBaseUrl(e.target.value)}
                                    placeholder="http://127.0.0.1:11434"
                                    style={{
                                        flex: 1, background: 'transparent', border: 'none', color: '#fff',
                                        padding: '10px', outline: 'none', fontFamily: 'monospace'
                                    }}
                                />
                            </div>
                            <button
                                onClick={handleRefreshModels}
                                disabled={loadingModels}
                                style={{
                                    background: '#3c3c3c', border: '1px solid #555', color: '#ccc',
                                    padding: '0 12px', borderRadius: 4, cursor: 'pointer',
                                    display: 'flex', alignItems: 'center', gap: 6
                                }}
                            >
                                <RefreshCw size={14} className={loadingModels ? 'spin' : ''} />
                            </button>
                        </div>
                    </div>

                    {/* Chat Model */}
                    <div style={{ marginBottom: 20 }}>
                        <label style={{ display: 'block', marginBottom: 8, color: '#ccc', fontSize: 13 }}>
                            Chat Model (e.g., qwen2.5-coder, llama3)
                        </label>
                        <div style={{ display: 'flex', alignItems: 'center', background: '#3c3c3c', border: '1px solid #555', borderRadius: 4, padding: '0 10px' }}>
                            <BrainCircuit size={16} color="#888" />
                            <select
                                value={chatModel}
                                onChange={(e) => setChatModel(e.target.value)}
                                style={{
                                    flex: 1, background: 'transparent', border: 'none', color: '#fff',
                                    padding: '10px', outline: 'none', fontFamily: 'monospace',
                                    appearance: 'none'
                                }}
                            >
                                <option value="" disabled>Select a model...</option>
                                {availableModels.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                        </div>
                    </div>

                    {/* Embedding Model */}
                    <div style={{ marginBottom: 20 }}>
                        <label style={{ display: 'block', marginBottom: 8, color: '#ccc', fontSize: 13 }}>
                            Embedding Model (for Project Context RAG)
                        </label>
                        <div style={{ display: 'flex', alignItems: 'center', background: '#3c3c3c', border: '1px solid #555', borderRadius: 4, padding: '0 10px' }}>
                            <BrainCircuit size={16} color="#888" />
                            <select
                                value={embeddingModel}
                                onChange={(e) => setEmbeddingModel(e.target.value)}
                                style={{
                                    flex: 1, background: 'transparent', border: 'none', color: '#fff',
                                    padding: '10px', outline: 'none', fontFamily: 'monospace',
                                    appearance: 'none'
                                }}
                            >
                                <option value="" disabled>Select an embedding model...</option>
                                {availableModels.map(m => <option key={m} value={m}>{m}</option>)}
                            </select>
                        </div>
                        <p style={{ marginTop: 8, fontSize: 11, color: '#888' }}>
                            We recommend downloading `<code style={{ color: '#9cdcfe' }}>nomic-embed-text</code>` via Ollama for best local RAG performance.
                        </p>
                    </div>

                    {status === 'error' && (
                        <div style={{ color: '#f48771', fontSize: 13, marginBottom: 15 }}>
                            {errorMsg}
                        </div>
                    )}

                    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
                        <button
                            onClick={onClose}
                            style={{
                                background: 'transparent', border: '1px solid #555', color: '#ccc',
                                padding: '8px 16px', borderRadius: 4, cursor: 'pointer', fontSize: 13
                            }}
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSave}
                            disabled={status === 'saving'}
                            style={{
                                background: '#0e639c', border: 'none', color: '#fff',
                                padding: '8px 16px', borderRadius: 4, cursor: 'pointer',
                                fontSize: 13, display: 'flex', alignItems: 'center', gap: 6
                            }}
                        >
                            {status === 'saved' ? (
                                <>
                                    <Check size={14} />
                                    <span>Saved</span>
                                </>
                            ) : status === 'saving' ? (
                                <span>Saving...</span>
                            ) : (
                                <span>Save Config</span>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
