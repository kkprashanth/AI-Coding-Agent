export interface EditorCursor {
  line: number;
  column: number;
}

export interface EditorState {
  openFiles: string[];
  cursorPositions: Record<string, EditorCursor | undefined>;
}

let currentState: EditorState = {
  openFiles: [],
  cursorPositions: {},
};

export function setEditorState(state: Partial<EditorState>) {
  currentState = {
    openFiles: state.openFiles ?? currentState.openFiles,
    cursorPositions: state.cursorPositions ?? currentState.cursorPositions,
  };
}

export function getEditorState(): EditorState {
  return currentState;
}

