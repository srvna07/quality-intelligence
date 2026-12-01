import { useMemo } from 'react';
import { diffLines } from 'diff';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { messages } from '../config/messages';
import { diffLineSx, diffViewSx, type DiffLineKind } from './diff-view-styles';

export interface DiffViewProps {
  before: string;
  after: string;
}

interface DiffLine {
  key: string;
  kind: DiffLineKind;
  text: string;
}

const LINE_PREFIX: Record<DiffLineKind, string> = {
  added: '+ ',
  removed: '- ',
  same: '  ',
};

const toLines = (before: string, after: string): DiffLine[] =>
  diffLines(before, after).flatMap((part, partIndex) => {
    const kind: DiffLineKind = part.added ? 'added' : part.removed ? 'removed' : 'same';
    return part.value
      .replace(/\n$/, '')
      .split('\n')
      .map((text, lineIndex) => ({ key: `${partIndex}-${lineIndex}`, kind, text }));
  });

export function DiffView({ before, after }: DiffViewProps) {
  const lines = useMemo(() => toLines(before, after), [before, after]);
  const hasChanges = lines.some((line) => line.kind !== 'same');

  if (!hasChanges) {
    return <Typography color="text.secondary">{messages.common.noDifferences}</Typography>;
  }

  return (
    <Box component="pre" sx={diffViewSx} aria-label={messages.common.diffLabel} tabIndex={0}>
      {lines.map((line) => (
        <Box key={line.key} component="span" sx={diffLineSx(line.kind)}>
          {`${LINE_PREFIX[line.kind]}${line.text}`}
        </Box>
      ))}
    </Box>
  );
}
