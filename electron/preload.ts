import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('agent', {
    runTask: (payload: { input: string, cwd?: string } | string) => ipcRenderer.invoke('agent:runTask', payload),
    updateEditorState: (payload: { currentFile?: string | null, rootPath?: string, openFiles?: string[], pinnedFiles?: string[] }) => ipcRenderer.send('agent:editorState', payload),
    onLog: (callback: (msg: string) => void) => {
        ipcRenderer.on('agent:log', (_event, msg) => callback(msg));
    },
    onStepStart: (callback: (step: any) => void) => {
        ipcRenderer.on('agent:step-start', (_event, step) => callback(step));
    },
    onStepComplete: (callback: (step: any) => void) => {
        ipcRenderer.on('agent:step-complete', (_event, step) => callback(step));
    },
    onError: (callback: (err: string) => void) => {
        ipcRenderer.on('agent:error', (_event, err) => callback(err));
    },
    onPatchPreview: (callback: (payload: { patchId: string, filePath: string, originalContent: string, newContent: string, diff: string }) => void) => {
        ipcRenderer.on('patch:preview', (_event, payload) => callback(payload));
    },
    approvePatch: (patchId: string) => ipcRenderer.send('patch:approve', patchId),
    rejectPatch: (patchId: string) => ipcRenderer.send('patch:reject', patchId)
});
contextBridge.exposeInMainWorld('fs', {
    readFile: (path: string) => ipcRenderer.invoke('fs:readFile', path),
    writeFile: (path: string, content: string) => ipcRenderer.invoke('fs:writeFile', path, content),
    readdir: (path: string) => ipcRenderer.invoke('fs:readdir', path)
});

contextBridge.exposeInMainWorld('terminal', {
    init: (cwd?: string) => ipcRenderer.send('terminal:init', cwd),
    write: (data: string) => ipcRenderer.send('terminal:write', data),
    resize: (cols: number, rows: number) => ipcRenderer.send('terminal:resize', cols, rows),
    onData: (callback: (data: string) => void) => {
        ipcRenderer.on('terminal:data', (_event, data) => callback(data));
    }
});

contextBridge.exposeInMainWorld('dialog', {
    openDirectory: () => ipcRenderer.invoke('dialog:openDirectory')
});

contextBridge.exposeInMainWorld('menu', {
    onOpenFolder: (callback: (path: string) => void) => {
        ipcRenderer.on('menu:open-folder', (_event, path) => callback(path));
    },
    onSaveFile: (callback: () => void) => {
        ipcRenderer.on('menu:save-file', () => callback());
    }
});

contextBridge.exposeInMainWorld('ai', {
    getOllamaConfig: () => ipcRenderer.invoke('ai:getOllamaConfig'),
    setOllamaConfig: (config: any) => ipcRenderer.invoke('ai:setOllamaConfig', config)
});
