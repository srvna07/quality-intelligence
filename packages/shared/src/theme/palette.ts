export const PASTEL_KEYS = ['lavender', 'sky', 'mint', 'peach', 'rose', 'lemon'] as const;
export type PastelKey = (typeof PASTEL_KEYS)[number];

export interface PastelTone {
  light: string;
  main: string;
  dark: string;
}

const pastel: Record<PastelKey, PastelTone> = {
  lavender: { light: '#F3F1FF', main: '#E3DEFF', dark: '#5C4EC3' },
  sky: { light: '#EEF5FF', main: '#D7E7FF', dark: '#285FB8' },
  mint: { light: '#EBF9F5', main: '#CDF0E6', dark: '#0F7167' },
  peach: { light: '#FFF3EC', main: '#FFE0CF', dark: '#9E4A2C' },
  rose: { light: '#FFF0F5', main: '#FBD9E6', dark: '#A33863' },
  lemon: { light: '#FFF9E6', main: '#FFEDB3', dark: '#856000' },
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

const darkPastel: Record<PastelKey, PastelTone> = {
  lavender: { light: '#221F3D', main: '#332D5C', dark: '#B9AEFF' },
  sky: { light: '#172537', main: '#203A57', dark: '#8EBBFF' },
  mint: { light: '#132B28', main: '#1C413B', dark: '#7ADCCB' },
  peach: { light: '#2E2019', main: '#4A3024', dark: '#FFB693' },
  rose: { light: '#2E1A24', main: '#4A2738', dark: '#F79BC0' },
  lemon: { light: '#2B2614', main: '#463C1A', dark: '#F2CF62' },
};

export const darkPalette = {
  ...palette,
  pastel: darkPastel,
  primary: {
    main: '#9DAEFF',
    light: '#C2CDFF',
    dark: '#6F82E0',
    contrastText: '#0b173d',
  },
  secondary: {
    main: '#5FD6D2',
    light: '#8FE5E2',
    dark: '#1caeab',
    contrastText: '#0b173d',
  },
  success: {
    main: '#4ADE9B',
    light: '#86EFC0',
    dark: '#10B981',
    contrastText: '#0b173d',
  },
  error: {
    main: '#FF8A8A',
    light: '#FFB3B3',
    dark: '#EF5350',
    contrastText: '#0b173d',
  },
  brand: {
    ink: '#060C22',
    indigo: '#9DAEFF',
    teal: '#5FD6D2',
  },
  background: {
    default: '#0E1328',
    paper: '#161C36',
  },
  text: {
    primary: '#E8EAF6',
    secondary: '#A7ADC4',
  },
  divider: '#2A3152',
};
