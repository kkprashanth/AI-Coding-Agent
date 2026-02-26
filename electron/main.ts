import { app, BrowserWindow, ipcMain, dialog, Menu } from 'electron';
import * as path from 'path';
import * as fs from 'fs';
import { AgentController } from '../src/agent/AgentController';
import { logger } from '../src/utils/logger';
import { PTY } from './pty';
import { loadTools } from '../src/tools';
import { loadSkills } from '../src/skills/loadSkills';
import { getOllamaConfig, setOllamaConfig, OllamaConfig } from '../src/api/ai';
import { AdvancedContextEngine } from '../src/context/AdvancedContextEngine';
import { setEditorState, getEditorState } from '../src/context/EditorStateStore';

import { EventBus } from '../src/events/EventBus';

// Load dot env just in case
import * as dotenv from 'dotenv';
import * as os from 'os';

dotenv.config();

let mainWindow: BrowserWindow | null = null;
let lastEditorState: { currentFile?: string | null; rootPath?: string; openFiles?: string[]; pinnedFiles?: string[] } = {};

process.on('uncaughtException', (err) => {
    try {
        fs.writeFileSync(path.join(require('os').homedir(), 'Desktop', 'fatal_error.log'), err.stack || err.toString());
    } catch (e) { }
});

process.on('unhandledRejection', (reason) => {
    try {
        fs.writeFileSync(path.join(require('os').homedir(), 'Desktop', 'fatal_rejection.log'), String(reason));
    } catch (e) { }
});

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        title: "AI Coding Agent",
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            nodeIntegration: false,
            contextIsolation: true
        }
    });

    // Create custom native application menu
    const template: Electron.MenuItemConstructorOptions[] = [
        {
            label: 'File',
            submenu: [
                {
                    label: 'Open Folder',
                    accelerator: process.platform === 'darwin' ? 'Cmd+O' : 'Ctrl+O',
                    click: async () => {
                        if (mainWindow) {
                            const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
                                properties: ['openDirectory']
                            });
                            if (!canceled && filePaths.length > 0) {
                                mainWindow.webContents.send('menu:open-folder', filePaths[0]);
                            }
                        }
                    }
                },
                { type: 'separator' },
                {
                    label: 'Save',
                    accelerator: process.platform === 'darwin' ? 'Cmd+S' : 'Ctrl+S',
                    click: () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('menu:save-file');
                        }
                    }
                },
                { type: 'separator' },
                { role: 'quit' }
            ]
        },
        { role: 'editMenu' },
        { role: 'viewMenu' },
        { role: 'windowMenu' }
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);

    if (process.env.NODE_ENV === 'development' || !app.isPackaged) {
        mainWindow.loadURL('http://localhost:5173');
        // mainWindow.webContents.openDevTools();
    } else {
        mainWindow.loadFile(path.join(__dirname, '../../index.html'));
    }
}

app.whenReady().then(async () => {
    // Initialize tools and skills first so the AI backend has access to them
    await loadTools(path.join(__dirname, '../src/tools'));
    await loadSkills(path.join(__dirname, '../src/skills'));

    createWindow();

    const baseToolContext = {
        cwd: process.cwd(),
        logger: logger
    };

    ipcMain.handle('agent:runTask', async (event, payload: { input: string, cwd?: string } | string) => {
        // Handle backwards compatibility if frontend sends just a string
        const input = typeof payload === 'string' ? payload : payload.input;
        const cwd = (typeof payload !== 'string' && payload.cwd) ? payload.cwd : baseToolContext.cwd;

        const toolContext = { ...baseToolContext, cwd };

        // Build context engine including open editor and pinned file info (best-effort).
        const contextEngine = new AdvancedContextEngine(toolContext.cwd, toolContext.logger);
        if (lastEditorState.openFiles && lastEditorState.openFiles.length > 0) {
            contextEngine.setOpenEditors(
                lastEditorState.openFiles.map(f => ({ filePath: f })),
            );
        } else if (lastEditorState.currentFile) {
            contextEngine.setOpenEditors([{ filePath: lastEditorState.currentFile }]);
        }
        if (lastEditorState.pinnedFiles && lastEditorState.pinnedFiles.length > 0) {
            for (const f of lastEditorState.pinnedFiles) {
                contextEngine.pinFile(f);
            }
        }

        const eventBus = new EventBus();

        // IPC Bridge for Phase K
        eventBus.subscribe('diff_generated', (eventData: any) => {
            if (mainWindow) {
                mainWindow.webContents.send('patch:preview', eventData.payload);
            }
        });

        // We also need to listen to IPC events from the renderer
        const onApprove = (_event: any, patchId: string) => {
            eventBus.publish('patch_approved', { patchId });
        };
        const onReject = (_event: any, patchId: string) => {
            eventBus.publish('patch_rejected', { patchId });
        };

        ipcMain.on('patch:approve', onApprove);
        ipcMain.on('patch:reject', onReject);

        const agent = new AgentController(toolContext, {
            onLog: (msg) => event.sender.send('agent:log', msg),
            onStepStart: (step) => event.sender.send('agent:step-start', step),
            onStepComplete: (step) => event.sender.send('agent:step-complete', step),
            onError: (err) => event.sender.send('agent:error', err ? err.toString() : 'Unknown error'),
        }, eventBus, contextEngine);

        // IPC Bridge for Phase K
        // We already created the eventBus above.

        try {
            const result = await agent.executeTask(input);
            // Cleanup IPC listeners after task finishes
            ipcMain.removeListener('patch:approve', onApprove);
            ipcMain.removeListener('patch:reject', onReject);
            return result;
        } catch (e) {
            console.error("Agent runTask error:", e);
            ipcMain.removeListener('patch:approve', onApprove);
            ipcMain.removeListener('patch:reject', onReject);
            throw e;
        }
    });

    ipcMain.on('agent:editorState', (_event, payload: { currentFile?: string | null; rootPath?: string; openFiles?: string[]; pinnedFiles?: string[] }) => {
        lastEditorState = payload || {};
        setEditorState({
            openFiles: lastEditorState.openFiles || [],
            cursorPositions: getEditorState().cursorPositions,
        });
    });

    ipcMain.handle('fs:readFile', async (_, filePath: string) => {
        return await fs.promises.readFile(filePath, 'utf8');
    });

    ipcMain.handle('fs:writeFile', async (_, filePath: string, content: string) => {
        await fs.promises.writeFile(filePath, content, 'utf8');
    });

    ipcMain.handle('fs:readdir', async (_, dirPath: string) => {
        const dirents = await fs.promises.readdir(dirPath, { withFileTypes: true });
        return dirents.map(d => ({ name: d.name, isDirectory: d.isDirectory() }));
    });

    ipcMain.handle('dialog:openDirectory', async () => {
        if (!mainWindow) return null;
        const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
            properties: ['openDirectory']
        });
        if (canceled) {
            return null;
        } else {
            mainWindow.webContents.send('menu:open-folder', filePaths[0]);
            return filePaths[0];
        }
    });

    ipcMain.handle('ai:getOllamaConfig', () => {
        return getOllamaConfig();
    });

    ipcMain.handle('ai:setOllamaConfig', (_, config: OllamaConfig) => {
        setOllamaConfig(config);
    });

    // --- PTY Terminal Integration ---
    let ptyInstance: PTY | null = null;

    ipcMain.on('terminal:init', (_, cwd?: string) => {
        if (ptyInstance) {
            ptyInstance.kill();
        }
        ptyInstance = new PTY(cwd);
        ptyInstance.onData((data) => {
            if (mainWindow) {
                mainWindow.webContents.send('terminal:data', data);
            }
        });
    });

    ipcMain.on('terminal:write', (_, data) => {
        ptyInstance?.write(data);
    });
    ipcMain.on('terminal:resize', (_, cols, rows) => {
        ptyInstance?.resize(cols, rows);
    });
    // ---------------------------------

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
