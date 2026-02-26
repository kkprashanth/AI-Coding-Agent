import React from 'react';
import Editor from '@monaco-editor/react';

interface EditorPanelProps {
    currentFile: string | null;
    fileContent: string;
    onContentChange: (newContent: string) => void;
    onSave: () => void;
    isPinned?: boolean;
    onTogglePin?: () => void;
}

export function EditorPanel({ currentFile, fileContent, onContentChange, onSave, isPinned, onTogglePin }: EditorPanelProps) {
    React.useEffect(() => {
        const handleMenuSave = () => {
            if (currentFile) onSave();
        };
        document.addEventListener('menu:save-file', handleMenuSave);
        return () => document.removeEventListener('menu:save-file', handleMenuSave);
    }, [currentFile, onSave]);

    if (!currentFile) {
        return (
            <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1e1e1e', color: '#888' }}>
                Select a file to start editing
            </div>
        );
    }

    // Determine language based on extension
    const getLanguage = (path: string) => {
        if (path.endsWith('.ts') || path.endsWith('.tsx')) return 'typescript';
        if (path.endsWith('.js') || path.endsWith('.jsx')) return 'javascript';
        if (path.endsWith('.json')) return 'json';
        if (path.endsWith('.md')) return 'markdown';
        if (path.endsWith('.css')) return 'css';
        if (path.endsWith('.html')) return 'html';
        return 'plaintext';
    };

    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
            <div style={{
                background: '#2d2d2d',
                color: '#ccc',
                padding: '8px 16px',
                fontSize: '14px',
                borderBottom: '1px solid #1e1e1e',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
            }}>
                <span>{currentFile.replace(/\\\\/g, '/').split('/').pop()}</span>
                <div>
                    {onTogglePin && (
                        <button
                            onClick={onTogglePin}
                            style={{
                                background: 'transparent',
                                border: 'none',
                                color: isPinned ? '#ffd700' : '#888',
                                cursor: 'pointer',
                                marginRight: 8,
                                fontSize: 12,
                            }}
                            title={isPinned ? 'Unpin file from context' : 'Pin file for context'}
                        >
                            {isPinned ? '★ Pinned' : '☆ Pin'}
                        </button>
                    )}
                    <span style={{ fontSize: '10px', marginRight: '10px', color: '#888' }}>Ctrl+S / Cmd+S to save</span>
                    <button
                        onClick={onSave}
                        style={{ background: '#0e639c', color: 'white', border: 'none', padding: '4px 8px', borderRadius: '2px', cursor: 'pointer' }}
                    >
                        Save
                    </button>
                </div>
            </div>
            <div style={{ flex: 1 }} onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                    e.preventDefault();
                    onSave();
                }
            }}>
                <Editor
                    height="100%"
                    language={getLanguage(currentFile)}
                    theme="vs-dark"
                    value={fileContent}
                    onChange={(value) => onContentChange(value || '')}
                    options={{
                        minimap: { enabled: false },
                        fontSize: 14,
                        wordWrap: 'on',
                        scrollBeyondLastLine: false,
                        automaticLayout: true,
                    }}
                />
            </div>
        </div>
    );
}
