import { Tool, ToolContext, ToolParameters } from '../types/tools';
import { getEditorState } from '../context/EditorStateStore';

export const tool: Tool = {
  name: 'GetOpenEditors',
  description:
    'Returns the list of files currently open in the IDE editor, including which one is active when available.',
  parameterSchema: {
    type: 'object',
    properties: {},
  },
  requiresPermission: false,
  execute: async (_parameters: ToolParameters, _context: ToolContext): Promise<any> => {
    const editorState = getEditorState();
    const files = editorState.openFiles || [];

    return {
      success: true,
      files: files.map((filePath, index) => ({
        filePath,
        isActive: index === 0,
        cursor: editorState.cursorPositions[filePath] || null,
      })),
    };
  },
};

