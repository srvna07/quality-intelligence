import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { fontWeights } from '@quality-intelligence/shared';

export const toneChipSx = (accent: PastelKey): SxProps<Theme> => ({
  bgcolor: `pastel.${accent}.main`,
  color: `pastel.${accent}.dark`,
  fontWeight: fontWeights.semiBold,
});
