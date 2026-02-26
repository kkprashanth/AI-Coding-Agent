import React from 'react';
import { Check, X } from 'lucide-react';

interface DiffPreviewProps {
    payload: {
        patchId: string;
        filePath: string;
        diff: string;
    } | null;
    onApprove: (patchId: string) => void;
    onReject: (patchId: string) => void;
}

export function DiffPreview({ payload, onApprove, onReject }: DiffPreviewProps) {
    if (!payload) return null;

    const lines = payload.diff.split('\\n');

    return (
        <div style={{
            margin: '10px 0',
            border: '1px solid #444',
            borderRadius: 6,
            background: '#1e1e1e',
            overflow: 'hidden'
        }}>
            <div style={{
                background: '#2d2d2d',
                padding: '8px 12px',
                fontSize: 12,
                color: '#ccc',
                borderBottom: '1px solid #444',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center'
            }}>
                <span title={payload.filePath} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '200px' }}>
                    {payload.filePath.split(/[\\\\/]/).pop()}
                </span>
                <span style={{ color: '#888' }}>Review Patch</span>
            </div>

            <div style={{
                padding: 12,
                maxHeight: 250,
                overflowY: 'auto',
                fontSize: 12,
                fontFamily: 'monospace',
                lineHeight: 1.4,
                whiteSpace: 'pre'
            }}>
                {lines.map((line, idx) => {
                    let color = '#ccc';
                    let bg = 'transparent';
                    if (line.startsWith('+')) {
                        color = '#84d984';
                        bg = 'rgba(0, 255, 0, 0.1)';
                    } else if (line.startsWith('-')) {
                        color = '#f1888f';
                        bg = 'rgba(255, 0, 0, 0.1)';
                    }

                    return (
                        <div key={idx} style={{ color, backgroundColor: bg, padding: '0 4px' }}>
                            {line}
                        </div>
                    );
                })}
            </div>

            <div style={{
                display: 'flex',
                borderTop: '1px solid #444',
                background: '#252526'
            }}>
                <button
                    onClick={() => onReject(payload.patchId)}
                    style={{
                        flex: 1,
                        padding: '10px 0',
                        background: 'transparent',
                        border: 'none',
                        borderRight: '1px solid #444',
                        color: '#f1888f',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: 6
                    }}
                >
                    <X size={14} /> Reject
                </button>
                <button
                    onClick={() => onApprove(payload.patchId)}
                    style={{
                        flex: 1,
                        padding: '10px 0',
                        background: 'transparent',
                        border: 'none',
                        color: '#84d984',
                        cursor: 'pointer',
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: 6
                    }}
                >
                    <Check size={14} /> Accept
                </button>
            </div>
        </div>
    );
}
