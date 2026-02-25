import * as fs from 'fs';
import * as path from 'path';
import { logger } from '../utils/logger';

export interface PinnedFile {
    filePath: string;
    content: string;
}

export class ContextManager {
    private pinnedFiles: Map<string, PinnedFile> = new Map();

    /**
     * Approximate heuristic token count: typically ~4 chars per token.
     * This is a simple back-of-the-napkin metric to avoid blowing up contexts.
     */
    private static readonly CHARS_PER_TOKEN = 4;
    private readonly maxContextTokens: number;

    /**
     * @param maxContextTokens Max token size allocated to dynamically loaded project context (files/structure)
     */
    constructor(maxContextTokens = 15000) {
        this.maxContextTokens = maxContextTokens;
    }

    public addFileToContext(filePath: string): void {
        const absPath = path.resolve(process.cwd(), filePath);
        if (!fs.existsSync(absPath)) {
            throw new Error(`File not found: ${filePath}`);
        }

        const content = fs.readFileSync(absPath, 'utf8');
        this.pinnedFiles.set(absPath, { filePath: absPath, content });
        logger.logAction(`Added file to context`, { filePath });
    }

    public removeFileFromContext(filePath: string): void {
        const absPath = path.resolve(process.cwd(), filePath);
        this.pinnedFiles.delete(absPath);
        logger.logAction(`Removed file from context`, { filePath });
    }

    public getPinnedFilesList(): string[] {
        return Array.from(this.pinnedFiles.keys());
    }

    public clear(): void {
        this.pinnedFiles.clear();
    }

    /**
     * Renders the current dynamic context string, ensuring we do not exceed token bounds.
     * Prioritizes files added to the `pinnedFiles` map, trimming them if necessary.
     */
    public getRenderedContext(): string {
        let contextStr = '## Pinned Context Files\\n';

        if (this.pinnedFiles.size === 0) {
            return contextStr + 'No files currently pinned.\\n';
        }

        let currentChars = 0;
        const maxChars = this.maxContextTokens * ContextManager.CHARS_PER_TOKEN;

        for (const [absPath, fileData] of this.pinnedFiles.entries()) {
            const relativePath = path.relative(process.cwd(), absPath);

            const fileHeader = `--- FILE: ${relativePath} ---\\n`;
            const fileContent = fileData.content;
            const fileAppendix = `\\n--- END FILE: ${relativePath} ---\\n\\n`;

            const blockStr = fileHeader + fileContent + fileAppendix;

            if (currentChars + blockStr.length > maxChars) {
                // Just truncate the content of the current file to fit if we're hitting the limit
                const remainingCapacity = maxChars - currentChars - fileHeader.length - fileAppendix.length;
                if (remainingCapacity > 0) {
                    const truncatedContent = fileContent.substring(0, remainingCapacity) + '\\n...[TRUNCATED TO FIT CONTEXT WINDOW]';
                    contextStr += fileHeader + truncatedContent + fileAppendix;
                    currentChars += maxChars; // effectively maxed
                    logger.logAction('ContextManager: Truncated pinned file to fit token limit', { relativePath });
                }
                break;
            } else {
                contextStr += blockStr;
                currentChars += blockStr.length;
            }
        }

        return contextStr;
    }
}
