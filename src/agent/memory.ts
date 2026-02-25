import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { Message } from '../types/messages';

const FORQ_SESSION_FILE = path.join(os.homedir(), '.forq', 'session.json');

export class SessionMemory {
    /**
     * Saves the current active conversation array to disk.
     */
    public static saveSession(conversation: Message[]): void {
        try {
            const dir = path.dirname(FORQ_SESSION_FILE);
            if (!fs.existsSync(dir)) {
                fs.mkdirSync(dir, { recursive: true });
            }
            fs.writeFileSync(FORQ_SESSION_FILE, JSON.stringify(conversation, null, 2), 'utf8');
        } catch (e) {
            // Intentionally swallow write errors here to avoid interrupting the REPL loop
            console.error('Failed to save session forq memory:', e);
        }
    }

    /**
     * Checks if a previous session exists.
     */
    public static hasPreviousSession(): boolean {
        return fs.existsSync(FORQ_SESSION_FILE);
    }

    /**
     * Loads the previous session conversation array from disk.
     */
    public static loadSession(): Message[] | null {
        try {
            if (fs.existsSync(FORQ_SESSION_FILE)) {
                const data = fs.readFileSync(FORQ_SESSION_FILE, 'utf8');
                return JSON.parse(data) as Message[];
            }
        } catch (e) {
            console.error('Failed to load session forq memory:', e);
        }
        return null;
    }

    /**
     * Clears the current stored session.
     */
    public static clearSession(): void {
        if (fs.existsSync(FORQ_SESSION_FILE)) {
            fs.unlinkSync(FORQ_SESSION_FILE);
        }
    }
}
