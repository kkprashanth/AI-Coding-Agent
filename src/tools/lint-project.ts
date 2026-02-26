import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { exec } from 'child_process';
import { Tool, ToolContext, ToolParameters } from '../types/tools';
import { SessionMemory } from '../agent/memory';

const execAsync = promisify(exec);

interface LintIssue {
  filePath: string;
  line?: number;
  column?: number;
  ruleId?: string;
  message: string;
  severity?: 'error' | 'warning';
}

function detectLintCommand(cwd: string): string | null {
  const pkgPath = path.join(cwd, 'package.json');
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const scripts = pkg.scripts || {};
    if (scripts.lint) return 'npm run lint';
    if (scripts['lint:fix']) return 'npm run lint:fix';
  } catch {
    // ignore
  }
  return null;
}

function parseLintIssues(output: string, cwd: string): LintIssue[] {
  const issues: LintIssue[] = [];
  const lines = output.split('\n');
  // Example ESLint stylish: path:line:col: message [rule]
  const pattern = /^(.+?):(\d+):(\d+):\s+(.*?)\s{2,}([a-zA-Z0-9\-\/]+)?$/;

  for (const line of lines) {
    const match = pattern.exec(line.trim());
    if (match) {
      const rel = match[1];
      const filePath = path.resolve(cwd, rel);
      const lineNum = Number(match[2]);
      const colNum = Number(match[3]);
      const message = match[4];
      const ruleId = match[5];
      issues.push({
        filePath,
        line: lineNum,
        column: colNum,
        message,
        ruleId,
        severity: 'error',
      });
    }
  }

  return issues;
}

export const tool: Tool = {
  name: 'LintProject',
  description:
    'Runs the project lint command (e.g. npm run lint) and returns structured lint issues, including file paths and locations.',
  parameterSchema: {
    type: 'object',
    properties: {
      commandOverride: {
        type: 'string',
        description: 'Optional explicit lint command to run instead of auto-detecting from package.json.',
      },
    },
  },
  requiresPermission: true,
  execute: async (parameters: ToolParameters, context: ToolContext): Promise<any> => {
    const cwd = context.cwd;
    const commandOverride = parameters.commandOverride as string | undefined;
    const lintCommand = commandOverride || detectLintCommand(cwd);

    if (!lintCommand) {
      return {
        success: false,
        reason: 'no_lint_script',
        message: 'No lint script found in package.json and no commandOverride provided.',
        issues: [],
      };
    }

    context.logger.logAction('LintProject Tool', { cwd, command: lintCommand });

    try {
      const { stdout, stderr } = await execAsync(lintCommand, { cwd });
      const combined = `${stdout}\n${stderr}`;
      const issues = parseLintIssues(combined, cwd);

      // Update session state: lastBuildCommand and unresolvedErrors (lint).
      const state = SessionMemory.getSessionState();
      const unresolvedErrors = [
        ...state.unresolvedErrors,
        ...issues.map((i) => ({
          filePath: i.filePath,
          message: i.message,
          source: 'lint' as const,
        })),
      ].slice(-100);
      SessionMemory.updateSessionState({
        lastBuildCommand: lintCommand,
        unresolvedErrors,
      });

      return {
        success: issues.length === 0,
        command: lintCommand,
        rawOutput: combined,
        issues,
      };
    } catch (e: any) {
      const combined = `${e.stdout || ''}\n${e.stderr || ''}`.trim();
      const issues = parseLintIssues(combined, cwd);

      const state = SessionMemory.getSessionState();
      const unresolvedErrors = [
        ...state.unresolvedErrors,
        ...issues.map((i) => ({
          filePath: i.filePath,
          message: i.message,
          source: 'lint' as const,
        })),
      ].slice(-100);
      SessionMemory.updateSessionState({
        lastBuildCommand: lintCommand,
        unresolvedErrors,
      });

      return {
        success: issues.length === 0,
        command: lintCommand,
        rawOutput: combined,
        issues,
        error: e.message,
      };
    }
  },
};

