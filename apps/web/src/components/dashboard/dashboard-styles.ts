import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { fontSizes, fontWeights, radii } from '@quality-intelligence/shared';

const CHART_HEIGHT = 140;
const BAR_GAP = 3;
const SWATCH_SIZE = 10;
const PERCENT = 100;
const BOUNCE_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

export const kpiGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
  gap: 2,
  mb: 3,
};

export const kpiTileSx = (accent: PastelKey): SxProps<Theme> => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 0.5,
  p: 2.5,
  borderRadius: `${radii.lg}px`,
  bgcolor: `pastel.${accent}.main`,
  color: `pastel.${accent}.dark`,
});

export const kpiValueSx: SxProps<Theme> = {
  fontSize: fontSizes['4xl'],
  fontWeight: fontWeights.extraBold,
  lineHeight: 1.1,
};

export const pipelineSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', lg: 'repeat(5, 1fr)' },
  gap: 1,
  mb: 3,
};

export const pipelineArrowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1,
  minWidth: 0,
};

export const pipelineArrowIconSx: SxProps<Theme> = {
  display: { xs: 'none', lg: 'block' },
};

export const pipelineStepSx = (accent: PastelKey): SxProps<Theme> => ({
  flexGrow: 1,
  minWidth: 0,
  alignSelf: 'stretch',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  p: 1.75,
  borderRadius: `${radii.md}px`,
  border: 1,
  borderColor: `pastel.${accent}.main`,
  bgcolor: 'background.paper',
  textAlign: 'left',
  transition: `transform 0.3s ${BOUNCE_EASING}, background-color 0.2s ease`,
  '&:hover': {
    bgcolor: `pastel.${accent}.light`,
    transform: 'translateY(-2px)',
  },
});

export const stepCountSx: SxProps<Theme> = {
  fontSize: fontSizes['3xl'],
  fontWeight: fontWeights.bold,
};

export const panelGridSx: SxProps<Theme> = {
  display: 'grid',
  gridTemplateColumns: { xs: '1fr', lg: '2fr 1fr' },
  gap: 3,
};

export const panelSx: SxProps<Theme> = {
  p: 2.5,
  borderRadius: `${radii.lg}px`,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
};

export const chartSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-end',
  gap: `${BAR_GAP}px`,
  height: CHART_HEIGHT,
  mt: 1,
};

export const chartBarSx = (passedRatio: number, failedRatio: number): SxProps<Theme> => ({
  flex: 1,
  height: '100%',
  display: 'flex',
  flexDirection: 'column-reverse',
  borderRadius: `${radii.sm / 2}px`,
  bgcolor: 'action.hover',
  overflow: 'hidden',
  backgroundImage: (theme) =>
    `linear-gradient(to top, ${theme.palette.pastel.mint.dark} ${passedRatio * PERCENT}%, ${theme.palette.pastel.rose.dark} ${passedRatio * PERCENT}%, ${theme.palette.pastel.rose.dark} ${(passedRatio + failedRatio) * PERCENT}%, transparent ${(passedRatio + failedRatio) * PERCENT}%)`,
});

export const chartLegendSx: SxProps<Theme> = {
  display: 'flex',
  gap: 2,
  mt: 1,
};

export const legendSwatchSx = (accent: PastelKey): SxProps<Theme> => ({
  display: 'inline-block',
  width: SWATCH_SIZE,
  height: SWATCH_SIZE,
  borderRadius: '50%',
  bgcolor: `pastel.${accent}.dark`,
  verticalAlign: 'middle',
});

export const sectionTitleSx: SxProps<Theme> = {
  mt: 3,
};

export const listRowSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 1,
  py: 1,
  borderBottom: 1,
  borderColor: 'divider',
  '&:last-of-type': {
    borderBottom: 0,
  },
};

export const visuallyHiddenSx: SxProps<Theme> = {
  position: 'absolute',
  width: 1,
  height: 1,
  p: 0,
  m: -1,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
};
