export const PASTEL_KEYS = ['lavender', 'sky', 'mint', 'peach', 'rose', 'lemon'] as const;
export type PastelKey = (typeof PASTEL_KEYS)[number];

export interface PastelTone {
  light: string;
  main: string;
  dark: string;
}

const pastel: Record<PastelKey, PastelTone> = {
  lavender: { light: '#F3F1FF', main: '#E3DEFF', dark: '#6A5AE0' },
  sky: { light: '#EEF5FF', main: '#D7E7FF', dark: '#2F6FD6' },
  mint: { light: '#EBF9F5', main: '#CDF0E6', dark: '#128A7E' },
  peach: { light: '#FFF3EC', main: '#FFE0CF', dark: '#D0623A' },
  rose: { light: '#FFF0F5', main: '#FBD9E6', dark: '#C9457A' },
  lemon: { light: '#FFF9E6', main: '#FFEDB3', dark: '#A87A00' },
};

export const palette = {
  pastel,
  primary: {
    main: '#2c3d8b',
    light: '#4a5bb0',
    dark: '#1f2b66',
    contrastText: '#FFFFFF',
  },
  secondary: {
    main: '#1caeab',
    light: '#4cc4c1',
    dark: '#14807e',
    contrastText: '#0b173d',
  },
  success: {
    main: '#047857',
    light: '#10B981',
    dark: '#065F46',
    contrastText: '#FFFFFF',
  },
  warning: {
    main: '#F59E0B',
    light: '#FBD65A',
    dark: '#92400E',
    contrastText: '#0b173d',
  },
  error: {
    main: '#C62828',
    light: '#EF5350',
    dark: '#8E1B1B',
    contrastText: '#FFFFFF',
  },
  brand: {
    ink: '#0b173d',
    indigo: '#2c3d8b',
    teal: '#1caeab',
  },
  background: {
    default: '#F7F7FC',
    paper: '#FFFFFF',
  },
  text: {
    primary: '#0b173d',
    secondary: '#5B6275',
  },
  divider: '#E1E4E9',
  grey: {
    50: '#FAFAFA',
    100: '#F5F5F5',
    200: '#EEEEEE',
    300: '#E0E0E0',
    400: '#BDBDBD',
    500: '#9E9E9E',
    600: '#757575',
    700: '#616161',
    800: '#424242',
    900: '#212121',
  },
};
