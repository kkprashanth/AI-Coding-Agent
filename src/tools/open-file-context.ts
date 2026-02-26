import * as fs from 'fs';
import * as path from 'path';
import { Tool, ToolContext, ToolParameters } from '../types/tools';
import { getEditorState } from '../context/EditorStateStore';

export const tool: Tool = {
  name: 'OpenFileContext',
  description:
    'Retrieves the full content and cursor/selection context for a given file path. Uses IDE editor state when available.',
  parameterSchema: {
    type: 'object',
    properties: {
      filePath: {
        type: 'string',
        description: 'Path to the file to open (relative to current working directory).',
      },
    },
    required: ['filePath'],
  },
  requiresPermission: true,
  execute: async (parameters: ToolParameters, context: ToolContext): Promise<any> => {
    const relPath = parameters.filePath as string;
    const resolvedPath = path.resolve(context.cwd, relPath);

    if (!fs.existsSync(resolvedPath)) {
      throw new Error(`File does not exist: ${resolvedPath}`);
    }

    const stats = fs.statSync(resolvedPath);
    if (!stats.isFile()) {
      throw new Error(`Path is not a file: ${resolvedPath}`);
    }

    const content = fs.readFileSync(resolvedPath, 'utf8');
    const editorState = getEditorState();
    const cursor = editorState.cursorPositions[resolvedPath] || null;

    return {
      success: true,
      filePath: resolvedPath,
      content,
      cursor,
    };
  },
};

