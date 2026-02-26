import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Tool, ToolContext, ToolParameters } from '../types/tools';
import { SessionMemory } from '../agent/memory';

function generateDiff(oldContent: string, newContent: string): string {
  const oldLines = oldContent.split('\n');
  const newLines = newContent.split('\n');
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

  return diff.join('\n');
}

/**
 * applyPatch tool
 *
 * Safely applies a content patch to a file by:
 * - validating that the current file content matches the expected originalContent (when provided)
 * - generating a human-readable diff
 * - writing the new content only if validation succeeds
 */
export const tool: Tool = {
  name: 'applyPatch',
  description:
    'Safely applies a content patch to a file. Validates the original content when provided, generates a diff, and only then writes the new content.',
  parameterSchema: {
    type: 'object',
    properties: {
      filePath: {
        type: 'string',
        description: 'Path to the file to patch (relative to current working directory).',
      },
      originalContent: {
        type: 'string',
        description:
          'The content the model believes is currently in the file. If provided, it MUST exactly match the on-disk content for the patch to be applied.',
      },
      newContent: {
        type: 'string',
        description: 'The full new file content after applying the patch.',
      },
    },
    required: ['filePath', 'newContent'],
  },
  requiresPermission: true,
  execute: async (parameters: ToolParameters, context: ToolContext): Promise<any> => {
    const { filePath, originalContent, newContent } = parameters as {
      filePath: string;
      originalContent?: string;
      newContent: string;
    };

    const resolvedPath = path.resolve(context.cwd, filePath);

    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`File does not exist: ${resolvedPath}`);
    }

    const stats = fs.statSync(resolvedPath);
    if (!stats.isFile()) {
      throw new Error(`Path is not a file: ${resolvedPath}`);
    }

    const currentContent = fs.readFileSync(resolvedPath, 'utf8');

    // If originalContent is provided, validate it matches disk to avoid clobbering concurrent edits.
    if (typeof originalContent === 'string' && currentContent !== originalContent) {
      throw new Error(
        `applyPatch validation failed: on-disk content does not match originalContent for ${resolvedPath}. The file may have changed since the patch was planned.`,
      );
    }

    const baseline = typeof originalContent === 'string' ? originalContent : currentContent;
    const diff = generateDiff(baseline, newContent);

    const isCLI = !process.versions?.electron;

    if (context.eventBus) {
      const patchId = uuidv4();
      context.eventBus.publish('diff_generated', {
        patchId,
        filePath: resolvedPath,
        originalContent: baseline,
        newContent,
        diff
      });

      if (!isCLI) {
        // Wait for approval in Desktop Mode
        let approved = false;
        try {
          approved = await new Promise<boolean>((resolve) => {
            const onApprove = (payload: any) => {
              if (payload.patchId === patchId) {
                cleanup();
                resolve(true);
              }
            };
            const onReject = (payload: any) => {
              if (payload.patchId === patchId) {
                cleanup();
                resolve(false);
              }
            };
            const unsubApprove = context.eventBus?.subscribe('patch_approved', onApprove);
            const unsubReject = context.eventBus?.subscribe('patch_rejected', onReject);

            const cleanup = () => {
              if (unsubApprove) unsubApprove();
              if (unsubReject) unsubReject();
            };
          });
        } catch (e) {
          approved = false;
        }

        if (!approved) {
          context.eventBus.publish('patch_reverted', { patchId, filePath });
          return {
            toolName: 'applyPatch',
            success: false,
            error: "user_rejected"
          };
        }
      }
    }

    fs.writeFileSync(resolvedPath, newContent, 'utf8');

    if (context.eventBus) {
      context.eventBus.publish('patch_applied', { filePath: resolvedPath });
    }

    const additions = diff.split('\n').filter((line) => line.startsWith('+ ')).length;
    const deletions = diff.split('\n').filter((line) => line.startsWith('- ')).length;

    context.logger.logAction('ApplyPatch Tool', {
      filePath,
      contentSizeBytes: newContent.length,
      diffSummary: `${additions} additions, ${deletions} deletions`,
      diff,
    });

    // Update session state: recentEdits and openFiles.
    const state = SessionMemory.getSessionState();
    const absPath = resolvedPath;
    const recentEdits = [absPath, ...state.recentEdits.filter((p) => p !== absPath)].slice(0, 50);
    const openFiles = [absPath, ...state.openFiles.filter((p) => p !== absPath)].slice(0, 50);
    SessionMemory.updateSessionState({
      recentEdits,
      openFiles,
    });

    return {
      filePath,
      message: 'Patch applied successfully',
      previousSizeBytes: currentContent.length,
      newSizeBytes: newContent.length,
      diffSummary: `${additions} additions, ${deletions} deletions`,
    };
  },
};

