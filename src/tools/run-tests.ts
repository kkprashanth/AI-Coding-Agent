import * as fs from 'fs';
import * as path from 'path';
import { promisify } from 'util';
import { exec } from 'child_process';
import { Tool, ToolContext, ToolParameters } from '../types/tools';
import { SessionMemory } from '../agent/memory';

const execAsync = promisify(exec);

interface TestFailure {
  filePath: string;
  message: string;
  testName?: string;
  location?: { line?: number; column?: number };
}

function detectTestCommand(cwd: string): string | null {
  const pkgPath = path.join(cwd, 'package.json');
  if (!fs.existsSync(pkgPath)) return null;
  try {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const scripts = pkg.scripts || {};
    if (scripts.test) return 'npm test';
    if (scripts['test:ci']) return 'npm run test:ci';
    if (scripts['test:unit']) return 'npm run test:unit';
  } catch {
    // ignore
  }
  return null;
}

function parseTestFailures(output: string, cwd: string): TestFailure[] {
  const failures: TestFailure[] = [];
  const lines = output.split('\n');
  const filePattern = /([^\s()]+?\.(?:ts|tsx|js|jsx)):(\d+)?:(\d+)?/;

  for (const line of lines) {
    if (/FAIL|Test suite failed|●/.test(line)) {
      const match = filePattern.exec(line);
      if (match) {
        const rel = match[1];
        const filePath = path.resolve(cwd, rel);
        const lineNum = match[2] ? Number(match[2]) : undefined;
        const colNum = match[3] ? Number(match[3]) : undefined;
        failures.push({
          filePath,
          message: line.trim(),
          location: { line: lineNum, column: colNum },
        });
      } else {
        failures.push({
          filePath: '',
          message: line.trim(),
        });
      }
    }
  }

  return failures;
}

export const tool: Tool = {
  name: 'RunTests',
  description:
    'Runs the project test suite using the detected package.json test script (e.g. npm test) and returns structured failure information.',
  parameterSchema: {
    type: 'object',
    properties: {
      commandOverride: {
        type: 'string',
        description: 'Optional explicit test command to run instead of auto-detecting from package.json.',
      },
    },
  },
  requiresPermission: true,
  execute: async (parameters: ToolParameters, context: ToolContext): Promise<any> => {
    const cwd = context.cwd;
    const commandOverride = parameters.commandOverride as string | undefined;
    const testCommand = commandOverride || detectTestCommand(cwd);

    if (!testCommand) {
      return {
        success: false,
        reason: 'no_test_script',
        message: 'No test script found in package.json and no commandOverride provided.',
        failures: [],
      };
    }

    context.logger.logAction('RunTests Tool', { cwd, command: testCommand });

    try {
      const { stdout, stderr } = await execAsync(testCommand, { cwd });
      const combined = `${stdout}\n${stderr}`;
      const failures = parseTestFailures(combined, cwd);

      const success = failures.length === 0;

      // Update session state: lastBuildCommand and unresolvedErrors (tests).
      const state = SessionMemory.getSessionState();
      const unresolvedErrors = [
        ...state.unresolvedErrors,
        ...failures
          .filter((f) => f.filePath)
          .map((f) => ({
            filePath: f.filePath,
            message: f.message,
            source: 'tests' as const,
          })),
      ].slice(-100);
      SessionMemory.updateSessionState({
        lastBuildCommand: testCommand,
        unresolvedErrors,
      });

      return {
        success: failures.length === 0,
        command: testCommand,
        rawOutput: combined,
        failures,
      };
    } catch (e: any) {
      const combined = `${e.stdout || ''}\n${e.stderr || ''}`.trim();
      const failures = parseTestFailures(combined, cwd);

      const state = SessionMemory.getSessionState();
      const unresolvedErrors = [
        ...state.unresolvedErrors,
        ...failures
          .filter((f) => f.filePath)
          .map((f) => ({
            filePath: f.filePath,
            message: f.message,
            source: 'tests' as const,
          })),
      ].slice(-100);
      SessionMemory.updateSessionState({
        lastBuildCommand: testCommand,
        unresolvedErrors,
      });

      return {
        success: false,
        command: testCommand,
        rawOutput: combined,
        failures,
        error: e.message,
      };
    }
  },
};

