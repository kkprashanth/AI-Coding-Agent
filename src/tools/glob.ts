import * as path from 'path';
import * as globLib from 'glob';
import { Tool, ToolContext, ToolParameters } from '../types/tools';

export const tool: Tool = {
  name: 'Glob',
  description:
    'Matches files in the workspace using a glob pattern (e.g. **/*.ts, src/**/*.tsx) and returns a structured list of paths.',
  parameterSchema: {
    type: 'object',
    properties: {
      pattern: {
        type: 'string',
        description: 'Glob pattern to search for (e.g. "**/*.ts").',
      },
      cwd: {
        type: 'string',
        description: 'Optional base directory to search from; defaults to the current working directory.',
      },
    },
    required: ['pattern'],
  },
  requiresPermission: false,
  execute: async (parameters: ToolParameters, context: ToolContext): Promise<any> => {
    const pattern = parameters.pattern as string;
    const baseDir = parameters.cwd
      ? path.resolve(context.cwd, parameters.cwd as string)
      : context.cwd;

    const matches = globLib.sync(pattern, {
      cwd: baseDir,
      nodir: false,
      absolute: true,
    });

    return {
      success: true,
      cwd: baseDir,
      pattern,
      matches: matches.map((p) => ({ filePath: p })),
    };
  },
};

