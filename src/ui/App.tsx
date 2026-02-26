import React, { useState } from 'react';
import { FileExplorer } from './components/FileExplorer';
import { EditorPanel } from './components/EditorPanel';
import { ChatPanel } from './components/ChatPanel';
import { TerminalPanel } from './components/TerminalPanel';
import { SettingsModal } from './components/SettingsModal';
import { Settings, Terminal as TerminalIcon } from 'lucide-react';

const WelcomeScreen = ({ onOpenFolder }: { onOpenFolder: () => void }) => {
    return (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ marginBottom: 40, textAlign: 'center' }}>
                <h1 style={{ color: '#fff', marginTop: 16, fontWeight: 500 }}>AI Coding Agent</h1>
            </div>

            <button
                onClick={onOpenFolder}
                style={{
                    background: '#0e639c', color: '#fff', border: 'none', padding: '8px 48px', borderRadius: 4,
                    fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12
                }}
                onMouseEnter={e => e.currentTarget.style.background = '#1177bb'}
                onMouseLeave={e => e.currentTarget.style.background = '#0e639c'}
            >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
                Open Folder
            </button>
        </div>
    );
};

export default function App() {
    const [currentFile, setCurrentFile] = useState<string | null>(null);
    const [fileContent, setFileContent] = useState<string>('');
    const [rootPath, setRootPath] = useState<string | undefined>(undefined);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [showTerminal, setShowTerminal] = useState(false);
    const [openFiles, setOpenFiles] = useState<string[]>([]);
    const [pinnedFiles, setPinnedFiles] = useState<string[]>([]);

    const fs = (window as any).fs;
    const menu = (window as any).menu;
    const agent = (window as any).agent;

    const syncEditorState = (nextCurrentFile: string | null, nextRootPath?: string) => {
        if (agent?.updateEditorState) {
            agent.updateEditorState({
                currentFile: nextCurrentFile,
                rootPath: nextRootPath ?? rootPath,
                openFiles,
                pinnedFiles,
            });
        }
    };

    const handleFileSelect = async (path: string) => {
        try {
            const content = await fs.readFile(path);
            setCurrentFile(path);
            setFileContent(content);

            setOpenFiles(prev => {
                const without = prev.filter(p => p !== path);
                const next = [path, ...without];
                // sync with backend using latest openFiles
                if (agent?.updateEditorState) {
                    agent.updateEditorState({
                        currentFile: path,
                        rootPath,
                        openFiles: next,
                        pinnedFiles,
                    });
                }
                return next;
            });
        } catch (e) {
            console.error('Failed to read file:', path, e);
        }
    };

    const handleSave = async () => {
        if (!currentFile) return;
        try {
            await fs.writeFile(currentFile, fileContent);
            console.log('File saved successfully');
        } catch (e) {
            console.error('Failed to save file:', currentFile, e);
        }
    };

    React.useEffect(() => {
        if (menu) {
            menu.onOpenFolder((path: string) => {
                setRootPath(path);
                setCurrentFile(null);
                setFileContent('');
                setOpenFiles([]);
                setPinnedFiles([]);
                if (agent?.updateEditorState) {
                    agent.updateEditorState({
                        currentFile: null,
                        rootPath: path,
                        openFiles: [],
                        pinnedFiles: [],
                    });
                }
            });
            menu.onSaveFile(() => {
                document.dispatchEvent(new Event('menu:save-file'));
            });
        }
    }, [menu]);

    const handleTogglePin = () => {
        if (!currentFile) return;
        setPinnedFiles(prev => {
            const exists = prev.includes(currentFile);
            const next = exists ? prev.filter(p => p !== currentFile) : [...prev, currentFile];
            syncEditorState(currentFile, rootPath);
            return next;
        });
    };

    React.useEffect(() => {
        const handleOpenSettings = () => setIsSettingsOpen(true);
        document.addEventListener('open-settings', handleOpenSettings);
        return () => document.removeEventListener('open-settings', handleOpenSettings);
    }, []);

    return (
        <div style={{
            display: 'flex',
            height: '100vh',
            width: '100vw',
            backgroundColor: '#1e1e1e',
            color: '#d4d4d4',
            fontFamily: 'system-ui, -apple-system, sans-serif'
        }}>
            {!rootPath ? (
                <>
                    <WelcomeScreen onOpenFolder={async () => {
                        const dialog = (window as any).dialog;
                        if (dialog) await dialog.openDirectory();
                    }} />
                    <ChatPanel rootPath={rootPath} />
                    <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
                </>
            ) : (
                <>
                    <FileExplorer rootPath={rootPath} onFileSelect={handleFileSelect} />

                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
                        <div style={{ position: 'absolute', top: 8, right: 16, zIndex: 100, display: 'flex', gap: 8 }}>
                            <button
                                onClick={() => setShowTerminal(!showTerminal)}
                                style={{
                                    background: 'transparent', border: 'none', color: showTerminal ? '#dcb67a' : '#888', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 4
                                }}
                                title="Toggle Terminal"
                            >
                                <TerminalIcon size={16} />
                            </button>
                            <button
                                onClick={() => setIsSettingsOpen(true)}
                                style={{
                                    background: 'transparent', border: 'none', color: '#888', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: 4
                                }}
                                title="Settings"
                                onMouseEnter={e => e.currentTarget.style.color = '#ccc'}
                                onMouseLeave={e => e.currentTarget.style.color = '#888'}
                            >
                                <Settings size={16} />
                            </button>
                        </div>

                        <div style={{ flex: showTerminal ? 2 : 1, minHeight: 0 }}>
                            <EditorPanel
                                currentFile={currentFile}
                                fileContent={fileContent}
                                onContentChange={setFileContent}
                                onSave={handleSave}
                                isPinned={!!currentFile && pinnedFiles.includes(currentFile)}
                                onTogglePin={handleTogglePin}
                            />
                        </div>
                        {showTerminal && (
                            <div style={{ flex: 1, borderTop: '1px solid #333', minHeight: 0 }}>
                                <TerminalPanel rootPath={rootPath} />
                            </div>
                        )}
                    </div>

                    <ChatPanel rootPath={rootPath} />
                    <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
                </>
            )
            }
        </div >
    );
}
