import Chip from '@mui/material/Chip';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { toneChipSx } from '../tone-chip-styles';

export function ToneChip({ label, accent }: { label: string; accent: PastelKey }) {
  return <Chip size="small" label={label} sx={toneChipSx(accent)} />;
}

const SCORE_ACCENTS: [number, PastelKey][] = [
  [80, 'mint'],
  [50, 'lemon'],
  [0, 'rose'],
];

export const scoreAccent = (score: number): PastelKey =>
  SCORE_ACCENTS.find(([min]) => score >= min)?.[1] ?? 'rose';

export const PRIORITY_TONES: Record<string, PastelKey> = {
  low: 'mint',
  medium: 'sky',
  high: 'peach',
  critical: 'rose',
};
