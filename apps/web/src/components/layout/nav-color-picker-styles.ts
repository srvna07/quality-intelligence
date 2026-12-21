import type { SxProps, Theme } from '@mui/material/styles';
import { radii } from '@quality-intelligence/shared';
import type { NavTone } from '../../theme/nav-tone';

const SWATCH_SIZE = 44;

export const navSwatchSx = (tone: NavTone, selected: boolean): SxProps<Theme> => ({
  display: 'grid',
  placeItems: 'center',
  width: SWATCH_SIZE,
  height: SWATCH_SIZE,
  borderRadius: `${radii.md}px`,
  border: selected ? 2 : 1,
  borderColor: selected ? 'primary.main' : 'text.secondary',
  color: tone.text,
  backgroundColor: tone.background,
});

export const navCustomizeSx: SxProps<Theme> = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 0.5,
  px: 3,
  pt: 1,
};
