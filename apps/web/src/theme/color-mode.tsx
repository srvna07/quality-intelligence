import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import type { PaletteMode } from '@mui/material';
import useMediaQuery from '@mui/material/useMediaQuery';
import { COLOR_MODES, createAppTheme } from '@quality-intelligence/shared';
import {
  COLOR_MODE_STORAGE_KEY,
  DEFAULT_NAV_COLOR,
  DEFAULT_NAV_INTENSITY,
  NAV_COLOR_STORAGE_KEY,
  NAV_COLORS,
  NAV_INTENSITIES,
  NAV_INTENSITY_STORAGE_KEY,
  type NavColor,
  type NavIntensity,
} from '@quality-intelligence/shared/tokens';
import { messages } from '../config/messages';
import { loadStored, saveStored } from '../lib/browser-storage';

const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';
const storedModeSchema = z.enum(COLOR_MODES).nullable();
const navColorSchema = z.enum(NAV_COLORS);
const navIntensitySchema = z.enum(NAV_INTENSITIES);

interface ColorModeValue {
  mode: PaletteMode;
  toggle: () => void;
  navColor: NavColor;
  setNavColor: (color: NavColor) => void;
  navIntensity: NavIntensity;
  setNavIntensity: (intensity: NavIntensity) => void;
}

const ColorModeContext = createContext<ColorModeValue | null>(null);

export function ColorModeProvider({ children }: { children: ReactNode }) {
  const prefersDark = useMediaQuery(DARK_SCHEME_QUERY, { noSsr: true });
  const [stored, setStored] = useState(() =>
    loadStored(COLOR_MODE_STORAGE_KEY, storedModeSchema, null),
  );
  const [navColor, setNavColor] = useState<NavColor>(() =>
    loadStored(NAV_COLOR_STORAGE_KEY, navColorSchema, DEFAULT_NAV_COLOR),
  );
  const [navIntensity, setNavIntensity] = useState<NavIntensity>(() =>
    loadStored(NAV_INTENSITY_STORAGE_KEY, navIntensitySchema, DEFAULT_NAV_INTENSITY),
  );
  const mode: PaletteMode = stored ?? (prefersDark ? 'dark' : 'light');
  const theme = useMemo(
    () =>
      createTheme(createAppTheme(mode), {
        components: {
          MuiCircularProgress: { defaultProps: { 'aria-label': messages.common.loading } },
        },
      }),
    [mode],
  );

  useEffect(() => {
    document.documentElement.style.colorScheme = mode;
  }, [mode]);

  const value = useMemo<ColorModeValue>(
    () => ({
      mode,
      toggle() {
        const next = mode === 'dark' ? 'light' : 'dark';
        saveStored(COLOR_MODE_STORAGE_KEY, next);
        setStored(next);
      },
      navColor,
      setNavColor(color) {
        saveStored(NAV_COLOR_STORAGE_KEY, color);
        setNavColor(color);
      },
      navIntensity,
      setNavIntensity(intensity) {
        saveStored(NAV_INTENSITY_STORAGE_KEY, intensity);
        setNavIntensity(intensity);
      },
    }),
    [mode, navColor, navIntensity],
  );

  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export function useColorMode() {
  const value = useContext(ColorModeContext);
  if (!value) throw new Error('useColorMode must be used inside ColorModeProvider');
  return value;
}
