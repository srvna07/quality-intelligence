import { useMemo } from 'react';
import CodeMirror, { EditorView } from '@uiw/react-codemirror';
import { markdown } from '@codemirror/lang-markdown';
import { python } from '@codemirror/lang-python';
import Box from '@mui/material/Box';
import { codeEditorSx } from './code-editor-styles';

export type CodeLanguage = 'markdown' | 'python';

const LANGUAGES = {
  markdown,
  python,
} satisfies Record<CodeLanguage, () => unknown>;

export interface CodeEditorProps {
  value: string;
  language: CodeLanguage;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  minHeight?: number;
  ariaLabel: string;
}

const DEFAULT_MIN_HEIGHT = 360;

export function CodeEditor({
  value,
  language,
  onChange,
  readOnly = false,
  minHeight = DEFAULT_MIN_HEIGHT,
  ariaLabel,
}: CodeEditorProps) {
  const extensions = useMemo(
    () => [
      LANGUAGES[language](),
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': ariaLabel }),
    ],
    [language, ariaLabel],
  );

  return (
    <Box sx={codeEditorSx}>
      <CodeMirror
        value={value}
        onChange={onChange}
        readOnly={readOnly}
        editable={!readOnly}
        extensions={extensions}
        minHeight={`${minHeight}px`}
        basicSetup={{ foldGutter: false }}
      />
    </Box>
  );
}
