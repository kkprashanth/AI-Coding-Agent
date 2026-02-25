import * as chokidar from 'chokidar';
import * as path from 'path';
import { logger } from '../utils/logger';
import { ensureCodebaseEmbeddings } from '../tools/semantic-search';
import { createEmbedding } from '../tools/semantic-embed';

export class FileWatcher {
    private watcher: chokidar.FSWatcher | null = null;
    private debounceTimer: NodeJS.Timeout | null = null;
    private pendingFiles: Set<string> = new Set();
    private watchDir: string = process.cwd();
    private debounceWaitMs: number;

    constructor(debounceWaitMs = 2000) {
        this.debounceWaitMs = debounceWaitMs;
    }

    /**
     * Starts watching a directory and sets up event listeners.
     */
    public startWatching(dirPath: string): void {
        if (this.watcher) {
            this.stopWatching();
        }

        this.watchDir = dirPath;
        logger.logAction('FileWatcher Started', { dirPath });

        // Ignore node_modules, .git, .forq, and common build folders
        this.watcher = chokidar.watch(dirPath, {
            ignored: [
                /(^|[\/\\])\../,            // ignore dotfiles
                /node_modules/,             // ignore node_modules
                /dist/,                     // ignore dist
                /build/,                    // ignore build
                /\.forq/                    // ignore internal forq data
            ],
            persistent: true,
            ignoreInitial: true,
        });

        this.watcher.on('add', (filePath: string) => this.queueUpdate(filePath, 'add'));
        this.watcher.on('change', (filePath: string) => this.queueUpdate(filePath, 'change'));
        this.watcher.on('unlink', (filePath: string) => this.queueUpdate(filePath, 'delete'));
    }

    public stopWatching(): void {
        if (this.watcher) {
            this.watcher.close();
            this.watcher = null;
        }
        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
            this.debounceTimer = null;
        }
    }

    private queueUpdate(filePath: string, eventType: string): void {
        // Only care about code/text files primarily
        const ext = path.extname(filePath).toLowerCase();
        const validExtensions = ['.ts', '.tsx', '.js', '.jsx', '.py', '.txt', '.md', '.json', '.html', '.css'];

        // Deletes we track too, but simpler to just re-trigger an index read broadly 
        // or handle atomic updates.
        if (!validExtensions.includes(ext) && ext !== '') {
            return;
        }

        this.pendingFiles.add(filePath);
        logger.logAction(`File event queued: ${eventType}`, { filePath });

        if (this.debounceTimer) {
            clearTimeout(this.debounceTimer);
        }

        this.debounceTimer = setTimeout(() => {
            this.processUpdates();
        }, this.debounceWaitMs);
    }

    private async processUpdates(): Promise<void> {
        const filesToProcess = Array.from(this.pendingFiles);
        this.pendingFiles.clear();

        if (filesToProcess.length === 0) return;

        logger.logAction(`Processing ${filesToProcess.length} pending file updates for semantic search...`);

        try {
            // Just re-invoke the core logic that parses and embeds snippets.
            await ensureCodebaseEmbeddings(".", this.watchDir, logger);
            logger.logAction('Background re-indexing completed successfully.');
        } catch (error) {
            logger.logError(error as Error, 'Background indexing failed');
        }
    }
}
