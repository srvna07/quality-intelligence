import { darken, lighten } from '@mui/material/styles';
import type { Theme } from '@mui/material/styles';
import {
  DEFAULT_NAV_COLOR,
  palette,
  type NavColor,
  type NavIntensity,
} from '@quality-intelligence/shared/tokens';
import { mix } from '../lib/mix-colors';

const PASTEL_SOFT_MIX = 0.5;
const DEEP_DARKEN = 0.4;
const MIST_LIGHTEN = { softest: 0.93, soft: 0.86, medium: 0.74 } as const;
const MIST_DARK_LIFT = { softest: 0.02, soft: 0.04, medium: 0.1 } as const;

export interface NavTone {
  color: NavColor;
  background: string;
  text: string;
  isDeep: boolean;
}

const isDeepIntensity = (intensity: NavIntensity): intensity is 'strong' | 'deep' =>
  intensity === 'strong' || intensity === 'deep';

function navBackground(theme: Theme, color: NavColor, intensity: NavIntensity): string {
  if (isDeepIntensity(intensity)) {
    const base = color === DEFAULT_NAV_COLOR ? palette.primary.main : palette.pastel[color].dark;
    return intensity === 'deep' ? darken(base, DEEP_DARKEN) : base;
  }
  if (color === DEFAULT_NAV_COLOR) {
    return theme.palette.mode === 'light'
      ? lighten(theme.palette.primary.main, MIST_LIGHTEN[intensity])
      : lighten(theme.palette.background.paper, MIST_DARK_LIFT[intensity]);
  }
  const { light, main } = theme.palette.pastel[color];
  if (intensity === 'softest') return light;
  return intensity === 'medium' ? main : mix(light, main, PASTEL_SOFT_MIX);
}

export function navTone(theme: Theme, color: NavColor, intensity: NavIntensity): NavTone {
  const isDeep = isDeepIntensity(intensity);
  const quietText =
    intensity === 'medium' ? theme.palette.text.primary : theme.palette.text.secondary;
  return {
    color,
    background: navBackground(theme, color, intensity),
    text: isDeep ? theme.palette.common.white : quietText,
    isDeep,
  };
}
