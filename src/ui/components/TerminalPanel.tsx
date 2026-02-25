import React, { useEffect, useRef } from 'react';
import { Terminal } from 'xterm';
import { FitAddon } from '@xterm/addon-fit';
import 'xterm/css/xterm.css';
interface TerminalPanelProps {
    rootPath?: string;
}

export function TerminalPanel({ rootPath }: TerminalPanelProps) {
    const terminalRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!terminalRef.current) return;

        // Initialize xterm.js
        const term = new Terminal({
            theme: {
                background: '#1e1e1e',
                foreground: '#cccccc',
                cursor: '#ffffff'
            },
            fontFamily: 'monospace',
            fontSize: 14,
            cursorBlink: true
        });

        const fitAddon = new FitAddon();
        term.loadAddon(fitAddon);

        term.open(terminalRef.current);
        fitAddon.fit();

        // Hook into global window.terminal interface exposed by preload.ts
        const terminalApi = (window as any).terminal;
        terminalApi.init(rootPath);

        // Handle terminal data from the IDE
        const disposable = term.onData((data) => {
            terminalApi.write(data);
        });

        // Handle incoming PTY data
        terminalApi.onData((data: string) => {
            term.write(data);
        });

        // Handle resize
        const resizeObserver = new ResizeObserver(() => {
            fitAddon.fit();
            const dims = fitAddon.proposeDimensions();
            if (dims) {
                terminalApi.resize(dims.cols, dims.rows);
            }
        });
        resizeObserver.observe(terminalRef.current);

        // Initial resize sync
        const initialDims = fitAddon.proposeDimensions();
        if (initialDims) {
            terminalApi.resize(initialDims.cols, initialDims.rows);
        }

        return () => {
            resizeObserver.disconnect();
            disposable.dispose();
            term.dispose();
        };
    }, []);

    return (
        <div style={{ width: '100%', height: '100%', background: '#1e1e1e' }}>
            <div style={{
                padding: '6px 15px',
                background: '#2d2d2d',
                borderTop: '1px solid #444',
                textTransform: 'uppercase',
                fontSize: '11px',
                letterSpacing: '1px',
                color: '#888',
                fontWeight: 'bold'
            }}>
                Terminal
            </div>
            <div
                ref={terminalRef}
                style={{ width: '100%', height: 'calc(100% - 26px)', overflow: 'hidden', padding: '10px' }}
            />
        </div>
    );
}
