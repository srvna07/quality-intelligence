import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { z } from 'zod';
import { CssBaseline, ThemeProvider, createTheme } from '@mui/material';
import type { PaletteMode } from '@mui/material';
import useMediaQuery from '@mui/material/useMediaQuery';
import { COLOR_MODES, createAppTheme } from '@quality-intelligence/shared';
import { COLOR_MODE_STORAGE_KEY } from '@quality-intelligence/shared/tokens';
import { messages } from '../config/messages';
import { loadStored, saveStored } from '../lib/browser-storage';

const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';
const storedModeSchema = z.enum(COLOR_MODES).nullable();

interface ColorModeValue {
  mode: PaletteMode;
  toggle: () => void;
}

const ColorModeContext = createContext<ColorModeValue | null>(null);

export function ColorModeProvider({ children }: { children: ReactNode }) {
  const prefersDark = useMediaQuery(DARK_SCHEME_QUERY, { noSsr: true });
  const [stored, setStored] = useState(() =>
    loadStored(COLOR_MODE_STORAGE_KEY, storedModeSchema, null),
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
    }),
    [mode],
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
