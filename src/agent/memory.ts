import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { Message } from '../types/messages';

const FORQ_SESSION_FILE = path.join(os.homedir(), '.forq', 'session.json');

export type ProjectType = 'nextjs' | 'react' | 'node' | 'unknown';

export interface SessionState {
    openFiles: string[];
    cursorPositions: Record<string, { line: number; column: number } | undefined>;
    recentEdits: string[];
    lastBuildCommand?: string;
    projectType: ProjectType;
    unresolvedErrors: { filePath: string; message: string; source: 'lint' | 'tests' | 'build' }[];
}

interface StoredSession {
    conversation: Message[];
    sessionState: SessionState;
}

const DEFAULT_SESSION_STATE: SessionState = {
    openFiles: [],
    cursorPositions: {},
    recentEdits: [],
    lastBuildCommand: undefined,
    projectType: 'unknown',
    unresolvedErrors: [],
};

export class SessionMemory {
    private static sessionState: SessionState = { ...DEFAULT_SESSION_STATE };

    private static ensureDir() {
        const dir = path.dirname(FORQ_SESSION_FILE);
        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }
    }

    private static readRaw(): StoredSession {
        try {
            if (fs.existsSync(FORQ_SESSION_FILE)) {
                const data = fs.readFileSync(FORQ_SESSION_FILE, 'utf8');
                const parsed = JSON.parse(data);

                // Backward compatibility: old format was just Message[]
                if (Array.isArray(parsed)) {
                    return {
                        conversation: parsed as Message[],
                        sessionState: { ...DEFAULT_SESSION_STATE },
                    };
                }

                const conversation = Array.isArray(parsed.conversation) ? parsed.conversation as Message[] : [];
                const sessionState = parsed.sessionState
                    ? { ...DEFAULT_SESSION_STATE, ...parsed.sessionState }
                    : { ...DEFAULT_SESSION_STATE };

                // Cache in memory for quick access
                this.sessionState = sessionState;

                return { conversation, sessionState };
            }
        } catch (e) {
            console.error('Failed to load session forq memory:', e);
        }
        // If anything goes wrong, fall back to empty conversation and default state.
        this.sessionState = { ...DEFAULT_SESSION_STATE };
        return { conversation: [], sessionState: this.sessionState };
    }

    private static writeRaw(conversation: Message[], sessionState: SessionState): void {
        try {
            this.ensureDir();
            const payload: StoredSession = {
                conversation,
                sessionState,
            };
            fs.writeFileSync(FORQ_SESSION_FILE, JSON.stringify(payload, null, 2), 'utf8');
        } catch (e) {
            // Intentionally swallow write errors here to avoid interrupting callers
            console.error('Failed to save session forq memory:', e);
        }
    }

    /**
     * Saves the current active conversation array to disk while preserving session state.
     */
    public static saveSession(conversation: Message[]): void {
        const current = this.readRaw();
        this.writeRaw(conversation, this.sessionState || current.sessionState || DEFAULT_SESSION_STATE);
    }

    /**
     * Checks if a previous session exists.
     */
    public static hasPreviousSession(): boolean {
        return fs.existsSync(FORQ_SESSION_FILE);
    }

    /**
     * Loads the previous session conversation array from disk.
     * SessionState is also hydrated internally for later access.
     */
    public static loadSession(): Message[] | null {
        const stored = this.readRaw();
        return stored.conversation.length > 0 ? stored.conversation : null;
    }

    /**
     * Returns the current in-memory SessionState.
     */
    public static getSessionState(): SessionState {
        // Ensure we are hydrated from disk at least once
        if (!this.sessionState) {
            const stored = this.readRaw();
            this.sessionState = stored.sessionState;
        }
        return this.sessionState;
    }

    /**
     * Updates session state with the provided partial data and persists it.
     * This method merges the partial into the existing state; callers should
     * perform any list appends/deduping before calling if needed.
     */
    public static updateSessionState(partial: Partial<SessionState>): void {
        const stored = this.readRaw();
        this.sessionState = {
            ...stored.sessionState,
            ...partial,
        };
        this.writeRaw(stored.conversation, this.sessionState);
    }

    /**
     * Clears the current stored session.
     */
    public static clearSession(): void {
        if (fs.existsSync(FORQ_SESSION_FILE)) {
            fs.unlinkSync(FORQ_SESSION_FILE);
        }
        this.sessionState = { ...DEFAULT_SESSION_STATE };
    }
}
