import * as fs from 'fs';
import * as path from 'path';
import { exec } from 'child_process';
import { promisify } from 'util';
import { logger } from '../utils/logger';
import { queryAI } from '../api/ai';
import { Message } from '../types/messages';
import { loadSystemPrompt } from '../config/systemPrompt';
import { getConfig } from '../utils/config';

const execAsync = promisify(exec);

export interface RefactorEdit {
    filePath: string;
    originalContent: string;
    newContent: string;
}

export class RefactorEngine {
    /**
     * Generates a set of file edits based on a global refactor goal.
     * Leverages a focused standard AI completion prompt (no tools) to just return code.
     */
    public async generateGlobalEdits(goal: string, scopePaths: string[]): Promise<RefactorEdit[]> {
        logger.logAction('Generating global edits', { goal, scopeCount: scopePaths.length });

        // Read all files in scope to provide context to the structural prompt
        const scopeData = scopePaths.map(p => {
            const absPath = path.resolve(process.cwd(), p);
            if (fs.existsSync(absPath)) {
                return {
                    filePath: absPath,
                    content: fs.readFileSync(absPath, 'utf8')
                };
            }
            return null;
        }).filter(Boolean) as { filePath: string; content: string }[];

        if (scopeData.length === 0) {
            throw new Error('No valid files found in the provided scope.');
        }

        let prompt = `You are a strict, precise global refactoring engine. 
Your goal: ${goal}

Below are the files in scope. Return ONLY valid JSON representing the exact edits needed.
Format:
[
  {
    "filePath": "/absolute/path/...",
    "newContent": "complete new replacement content..."
  }, ...
]

DO NOT wrap in markdown \`\`\`json block. Just raw JSON output.
`;

        for (const f of scopeData) {
            prompt += `\\n--- FILE: ${f.filePath} ---\\n${f.content}\\n--- END FILE ---\\n`;
        }

        // Prepare conversation for the AI query
        const sysPrompt = loadSystemPrompt(); // Using base system, though we override instruction heavily in user prompt
        const messages: Message[] = [
            sysPrompt,
            { role: 'user', content: prompt }
        ];

        try {
            const response = await queryAI(messages); // standard completion
            let rawText = response.text.trim();

            // Cleanup markdown artifacts if the AI inevitably includes them
            if (rawText.startsWith('```json')) {
                rawText = rawText.replace(/^```json/, '').replace(/```$/, '').trim();
            } else if (rawText.startsWith('```')) {
                rawText = rawText.replace(/^```/, '').replace(/```$/, '').trim();
            }

            const parsed = JSON.parse(rawText) as { filePath: string; newContent: string }[];

            return parsed.map(edit => {
                // Find original content
                const orig = scopeData.find(s => s.filePath === edit.filePath);
                return {
                    filePath: edit.filePath,
                    originalContent: orig ? orig.content : '',
                    newContent: edit.newContent
                };
            });
        } catch (e: any) {
            logger.logError(e, 'Failed to generate correct global edits payload');
            throw new Error(`AI generated invalid edit JSON format: ${e.message}`);
        }
    }

    /**
     * Applies the edits, runs verification logic (e.g. npm run build), and auto-reverts on failure.
     */
    public async applyEditsAndVerify(edits: RefactorEdit[], verificationCommand?: string): Promise<{ success: boolean; log: string }> {
        logger.logAction(`Applying ${edits.length} edits...`);
        let log = '';

        // 1. Apply Edits (diff-first with validation)
        for (const edit of edits) {
            try {
                // Validate that the file has not changed since edits were planned.
                const exists = fs.existsSync(edit.filePath);
                if (!exists) {
                    log += `Skipped edit for ${edit.filePath}: file no longer exists.\\n`;
                    continue;
                }

                const current = fs.readFileSync(edit.filePath, 'utf8');
                if (current !== edit.originalContent) {
                    log += `Skipped edit for ${edit.filePath}: on-disk content diverged from planned original content.\\n`;
                    continue;
                }

                // Generate a simple diff for logging purposes.
                const diff = this.generateDiff(edit.originalContent, edit.newContent);
                fs.writeFileSync(edit.filePath, edit.newContent, 'utf8');

                const additions = diff.split('\\n').filter((line) => line.startsWith('+ ')).length;
                const deletions = diff.split('\\n').filter((line) => line.startsWith('- ')).length;

                log += `Applied edit to ${edit.filePath} (${additions} additions, ${deletions} deletions).\\n`;
            } catch (e: any) {
                log += `Failed to write ${edit.filePath}: ${e.message}\\n`;
                // immediate revert of partials is risky, but let's try a full revert if any writing fails
                await this.revertEdits(edits);
                return { success: false, log: log + 'Reverted all edits due to write failure.' };
            }
        }

        // 2. Verify
        const cmd = verificationCommand || getConfig().repl?.buildCmd || 'npm run build';
        log += `\\nVerifying edits using command: ${cmd}\\n`;

        try {
            // Check if command makes sense to run in cwd context
            const hasPackageJson = fs.existsSync(path.join(process.cwd(), 'package.json'));
            if (cmd.startsWith('npm') && !hasPackageJson) {
                log += 'Verification skipped: No package.json found to run npm commands.\\n';
                return { success: true, log };
            }

            const { stdout, stderr } = await execAsync(cmd, { cwd: process.cwd() });
            log += `Verification Passed:\\n${stdout}\\n${stderr}\\n`;
            return { success: true, log };
        } catch (e: any) {
            // 3. Revert on failure
            log += `\\nVerification Failed! Auto-reverting...\\n${e.message}\\n${e.stdout || ''}\\n${e.stderr || ''}\\n`;
            await this.revertEdits(edits);
            log += 'Reverted all edits cleanly.\\n';
            return { success: false, log };
        }
    }

    private generateDiff(oldContent: string, newContent: string): string {
        const oldLines = oldContent.split('\\n');
        const newLines = newContent.split('\\n');
        const diff: string[] = [];

        const maxLines = Math.max(oldLines.length, newLines.length);

        for (let i = 0; i < maxLines; i++) {
            const oldLine = i < oldLines.length ? oldLines[i] : null;
            const newLine = i < newLines.length ? newLines[i] : null;

            if (oldLine === newLine) {
                diff.push(`  ${oldLine ?? ''}`);
            } else {
                if (oldLine !== null) {
                    diff.push(`- ${oldLine}`);
                }
                if (newLine !== null) {
                    diff.push(`+ ${newLine}`);
                }
            }
        }

        return diff.join('\\n');
    }

    private async revertEdits(edits: RefactorEdit[]): Promise<void> {
        for (const edit of edits) {
            if (edit.originalContent) {
                fs.writeFileSync(edit.filePath, edit.originalContent, 'utf8');
            } else {
                // If it was a purely newly created file by the AI (edge case, usually we replace), delete it
                if (fs.existsSync(edit.filePath)) {
                    fs.unlinkSync(edit.filePath);
                }
            }
        }
    }
}
