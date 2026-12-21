import { PASTEL_KEYS } from '../theme/palette';

export const NAV_COLOR_STORAGE_KEY = 'qi.navColor';
export const DEFAULT_NAV_COLOR = 'mist';
export const NAV_COLORS = [DEFAULT_NAV_COLOR, ...PASTEL_KEYS] as const;
export type NavColor = (typeof NAV_COLORS)[number];

export const NAV_COLOR_LABELS: Record<NavColor, string> = {
  mist: 'Mist',
  lavender: 'Lavender',
  sky: 'Sky',
  mint: 'Mint',
  peach: 'Peach',
  rose: 'Rose',
  lemon: 'Lemon',
};

export const NAV_INTENSITY_STORAGE_KEY = 'qi.navIntensity';
export const NAV_INTENSITIES = ['softest', 'soft', 'medium', 'strong', 'deep'] as const;
export type NavIntensity = (typeof NAV_INTENSITIES)[number];
export const DEFAULT_NAV_INTENSITY: NavIntensity = 'soft';

export const NAV_INTENSITY_LABELS: Record<NavIntensity, string> = {
  softest: 'Softest',
  soft: 'Soft',
  medium: 'Medium',
  strong: 'Strong',
  deep: 'Deep',
};
