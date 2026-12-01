import { createTheme } from '@mui/material/styles';
import type { PaletteMode, Shadows } from '@mui/material/styles';
import { darkPalette, palette } from './palette';
import type { PastelKey, PastelTone } from './palette';
import {
  fontFamilies,
  fontSizes,
  fontWeights,
  iconSizes,
  lineHeights,
  radii,
  typographyOptions,
} from './typography';

declare module '@mui/material/styles' {
  interface Palette {
    brand: {
      ink: string;
      indigo: string;
      teal: string;
    };
    pastel: Record<PastelKey, PastelTone>;
  }
  interface PaletteOptions {
    brand?: {
      ink?: string;
      indigo?: string;
      teal?: string;
    };
    pastel?: Record<PastelKey, PastelTone>;
  }
}

const TIER_0 = 'none';
const TIER_1 = '0 1px 2px rgba(11,23,61,0.04), 0 1px 3px rgba(11,23,61,0.06)';
const TIER_2 = '0 2px 4px rgba(11,23,61,0.04), 0 4px 8px rgba(11,23,61,0.06)';
const TIER_3 = '0 4px 12px rgba(11,23,61,0.06), 0 2px 6px rgba(11,23,61,0.04)';
const TIER_4 = '0 8px 16px rgba(11,23,61,0.08), 0 4px 8px rgba(11,23,61,0.05)';
const TIER_5 = '0 12px 24px rgba(11,23,61,0.10), 0 6px 12px rgba(11,23,61,0.06)';
const TIER_6 = '0 20px 40px rgba(11,23,61,0.12), 0 10px 20px rgba(11,23,61,0.06)';

const shadows: Shadows = [
  TIER_0,
  TIER_1,
  TIER_1,
  TIER_2,
  TIER_2,
  TIER_3,
  TIER_3,
  TIER_4,
  TIER_4,
  TIER_5,
  TIER_5,
  TIER_5,
  TIER_5,
  TIER_6,
  TIER_6,
  TIER_6,
  TIER_6,
  TIER_6,
  TIER_6,
  TIER_6,
  TIER_6,
  TIER_6,
  TIER_6,
  TIER_6,
  TIER_6,
];

const PALETTES = { light: palette, dark: darkPalette } as const;

export const COLOR_MODES = ['light', 'dark'] as const;

export function createAppTheme(mode: PaletteMode) {
  const tones = PALETTES[mode];
  const theme = createTheme({
    spacing: 6.4,
    palette: {
      mode,
      primary: tones.primary,
      secondary: tones.secondary,
      success: tones.success,
      warning: tones.warning,
      error: tones.error,
      brand: tones.brand,
      pastel: tones.pastel,
      background: tones.background,
      text: tones.text,
      divider: tones.divider,
      grey: tones.grey,
    },
    shape: {
      borderRadius: radii.md,
    },
    shadows,
    typography: typographyOptions,
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: {
            overflowX: 'clip',
          },
          body: {
            overflowX: 'clip',
          },
        },
      },
      MuiButton: {
        defaultProps: {
          disableElevation: true,
        },
        styleOverrides: {
          root: {
            borderRadius: 999,
            paddingLeft: 24,
            paddingRight: 24,
            paddingTop: 10,
            paddingBottom: 10,
            transition: 'transform 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease',
            '&:active': {
              transform: 'scale(0.97)',
            },
          },
          contained: {
            boxShadow: TIER_1,
            '&:hover': {
              boxShadow: TIER_3,
              transform: 'translateY(-1px)',
            },
          },
        },
      },
      MuiAppBar: {
        defaultProps: {
          elevation: 0,
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
        },
      },
      MuiPaper: {
        defaultProps: {
          elevation: 1,
        },
        styleOverrides: {
          root: {
            backgroundImage: 'none',
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
              borderWidth: 2,
            },
          },
        },
      },
    },
  });

  theme.typography.h1 = {
    ...theme.typography.h1,
    [theme.breakpoints.down('md')]: {
      fontSize: fontSizes['5xl'],
    },
  };
  theme.typography.h2 = {
    ...theme.typography.h2,
    [theme.breakpoints.down('md')]: {
      fontSize: fontSizes['3xl'],
    },
  };

  return theme;
}

export const theme = createAppTheme('light');

export { fontFamilies, fontSizes, fontWeights, iconSizes, lineHeights, radii, typographyOptions };
