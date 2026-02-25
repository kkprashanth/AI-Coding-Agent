import React, { useState, useEffect } from 'react';
import { Folder, File, ChevronRight, ChevronDown } from 'lucide-react';

interface FileNode {
    name: string;
    isDirectory: boolean;
    path: string;
    children?: FileNode[];
    isOpen?: boolean;
}

interface FileExplorerProps {
    onFileSelect: (path: string) => void;
    rootPath?: string;
}

export function FileExplorer({ onFileSelect, rootPath }: FileExplorerProps) {
    const [tree, setTree] = useState<FileNode[]>([]);
    const [loading, setLoading] = useState(true);

    // Extend the global Window interface to include our fs methods
    const fs = (window as any).fs;

    const loadDirectory = async (path: string): Promise<FileNode[]> => {
        try {
            const items = await fs.readdir(path);
            // Sort: folders first, then alphabetized
            const sorted = items.sort((a: any, b: any) => {
                if (a.isDirectory && !b.isDirectory) return -1;
                if (!a.isDirectory && b.isDirectory) return 1;
                return a.name.localeCompare(b.name);
            });

            return sorted.map((item: any) => ({
                name: item.name,
                isDirectory: item.isDirectory,
                path: `${path}/${item.name}`,
                isOpen: false
            }));
        } catch (e) {
            console.error('Failed to load directory:', path, e);
            return [];
        }
    };

    useEffect(() => {
        if (!rootPath) {
            setTree([]);
            setLoading(false);
            return;
        }

        const initTree = async () => {
            setLoading(true);
            const rootItems = await loadDirectory(rootPath);
            setTree(rootItems);
            setLoading(false);
        };
        initTree();
    }, [rootPath]);

    const toggleFolder = async (nodePath: string) => {
        // DFS to find and toggle
        const newTree = [...tree];

        const findAndToggle = async (nodes: FileNode[]): Promise<boolean> => {
            for (let i = 0; i < nodes.length; i++) {
                if (nodes[i].path === nodePath) {
                    if (nodes[i].isDirectory) {
                        nodes[i].isOpen = !nodes[i].isOpen;
                        if (nodes[i].isOpen && !nodes[i].children) {
                            // Load children lazily
                            nodes[i].children = await loadDirectory(nodes[i].path);
                        }
                    }
                    return true;
                }
                if (nodes[i].children && await findAndToggle(nodes[i].children!)) {
                    return true;
                }
            }
            return false;
        };

        await findAndToggle(newTree);
        setTree(newTree);
    };

    const renderNode = (node: FileNode, depth = 0) => {
        return (
            <div key={node.path}>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        padding: `4px 8px 4px ${depth * 15 + 8}px`,
                        cursor: 'pointer',
                        color: '#ccc',
                        fontSize: '13px',
                        userSelect: 'none'
                    }}
                    onClick={() => node.isDirectory ? toggleFolder(node.path) : onFileSelect(node.path)}
                    onMouseEnter={(e) => e.currentTarget.style.background = '#2a2d2e'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                >
                    {node.isDirectory ? (
                        <span style={{ marginRight: 4, display: 'flex', alignItems: 'center' }}>
                            {node.isOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            <Folder size={14} color="#dcb67a" style={{ marginLeft: 4 }} />
                        </span>
                    ) : (
                        <span style={{ marginLeft: 18, marginRight: 4, display: 'flex', alignItems: 'center' }}>
                            <File size={14} color="#519aba" />
                        </span>
                    )}
                    <span style={{ marginLeft: 4 }}>{node.name}</span>
                </div>
                {node.isDirectory && node.isOpen && node.children && (
                    <div>{node.children.map(child => renderNode(child, depth + 1))}</div>
                )}
            </div>
        );
    };

    return (
        <div style={{ width: 250, background: '#252526', borderRight: '1px solid #333', overflowY: 'auto', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '10px 15px', textTransform: 'uppercase', fontSize: '11px', letterSpacing: '1px', color: '#888', fontWeight: 'bold' }}>
                Explorer
            </div>

            {!rootPath ? (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 20, textAlign: 'center' }}>
                    <p style={{ color: '#888', fontSize: 13, marginBottom: 15 }}>You have not yet opened a folder.</p>
                    <button
                        onClick={async () => {
                            const dialog = (window as any).dialog;
                            if (dialog) await dialog.openDirectory();
                        }}
                        style={{
                            background: '#0e639c',
                            color: '#fff',
                            border: 'none',
                            padding: '6px 12px',
                            borderRadius: 2,
                            cursor: 'pointer',
                            fontSize: 13,
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = '#1177bb'}
                        onMouseLeave={e => e.currentTarget.style.background = '#0e639c'}
                    >
                        Open Folder
                    </button>
                </div>
            ) : loading ? (
                <div style={{ padding: 15, color: '#888', fontSize: 13 }}>Loading workspace...</div>
            ) : (
                <div>{tree.map(node => renderNode(node, 0))}</div>
            )}
        </div>
    );
}
