import type { TypographyVariantsOptions } from '@mui/material/styles';

export const fontFamilies = {
  heading: '"Manrope Variable", "Manrope", system-ui, -apple-system, "Segoe UI", Arial, sans-serif',
  body: '"Manrope Variable", "Manrope", system-ui, -apple-system, "Segoe UI", Arial, sans-serif',
} as const;

export const fontSizes = {
  xs: '12px',
  sm: '13px',
  md: '14px',
  base: '15px',
  lg: '16px',
  xl: '18px',
  '2xl': '20px',
  '3xl': '24px',
  '4xl': '30px',
  '5xl': '36px',
  '6xl': '44px',
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
} as const;

export const iconSizes = {
  xs: 16,
  sm: 18,
  md: 20,
  lg: 24,
  xl: 28,
  '2xl': 32,
  display: 64,
} as const;

export const fontWeights = {
  regular: 400,
  medium: 500,
  semiBold: 600,
  bold: 700,
  extraBold: 800,
  black: 900,
} as const;

export const lineHeights = {
  none: 1,
  tight: 1.25,
  snug: 1.35,
  normal: 1.5,
  relaxed: 1.6,
  loose: 1.75,
} as const;

export const typographyOptions: TypographyVariantsOptions & {
  fontSize?: number;
  htmlFontSize?: number;
} = {
  fontFamily: fontFamilies.body,
  fontSize: 14,
  htmlFontSize: 16,
  h1: {
    fontFamily: fontFamilies.heading,
    fontWeight: fontWeights.bold,
    letterSpacing: '-0.02em',
    fontSize: fontSizes['6xl'],
    lineHeight: lineHeights.tight,
  },
  h2: {
    fontFamily: fontFamilies.heading,
    fontWeight: fontWeights.extraBold,
    letterSpacing: '-0.02em',
    fontSize: fontSizes['4xl'],
    lineHeight: lineHeights.tight,
  },
  h3: {
    fontFamily: fontFamilies.heading,
    fontWeight: fontWeights.bold,
    letterSpacing: '-0.01em',
    fontSize: fontSizes['3xl'],
    lineHeight: lineHeights.tight,
  },
  h4: {
    fontFamily: fontFamilies.heading,
    fontWeight: fontWeights.bold,
    letterSpacing: '-0.01em',
    fontSize: fontSizes['2xl'],
    lineHeight: lineHeights.snug,
  },
  h5: {
    fontFamily: fontFamilies.heading,
    fontWeight: fontWeights.bold,
    fontSize: fontSizes.xl,
    lineHeight: lineHeights.snug,
  },
  h6: {
    fontFamily: fontFamilies.heading,
    fontWeight: fontWeights.bold,
    fontSize: fontSizes.lg,
    lineHeight: lineHeights.normal,
  },
  subtitle1: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semiBold,
    lineHeight: lineHeights.normal,
  },
  subtitle2: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.base,
    fontWeight: fontWeights.semiBold,
    lineHeight: lineHeights.normal,
  },
  body1: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.base,
    lineHeight: lineHeights.relaxed,
  },
  body2: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.md,
    lineHeight: lineHeights.normal,
  },
  button: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.base,
    fontWeight: fontWeights.semiBold,
    textTransform: 'none',
  },
  caption: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.sm,
    lineHeight: lineHeights.normal,
  },
  overline: {
    fontFamily: fontFamilies.body,
    fontSize: fontSizes.xs,
    fontWeight: fontWeights.bold,
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
  },
};
