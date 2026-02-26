export { };

declare global {
    interface Window {
        agent: {
            runTask: (payload: { input: string, cwd?: string } | string) => Promise<{ success: boolean; state: any }>;
            onLog: (cb: (msg: string) => void) => void;
            onStepStart: (cb: (step: any) => void) => void;
            onStepComplete: (cb: (step: any) => void) => void;
            onError: (cb: (err: string) => void) => void;
            updateEditorState: (payload: any) => void;
            onPatchPreview: (cb: (payload: any) => void) => void;
            approvePatch: (patchId: string) => void;
            rejectPatch: (patchId: string) => void;
        };
        fs: {
            readFile: (path: string) => Promise<string>;
            writeFile: (path: string, content: string) => Promise<void>;
            readdir: (path: string) => Promise<Array<{ name: string; isDirectory: boolean }>>;
        };
        terminal: {
            write: (data: string) => void;
            resize: (cols: number, rows: number) => void;
            onData: (cb: (data: string) => void) => void;
        };
    }
}
