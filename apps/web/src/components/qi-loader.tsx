import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { LOADER_FADE_DURATION_MS } from '@quality-intelligence/shared/tokens';
import { assets } from '../config/assets';
import { messages } from '../config/messages';
import {
  barSx,
  barTrackSx,
  logoStageSx,
  logoSx,
  qiLoaderSx,
  sheenSx,
  type QiLoaderVariant,
} from './qi-loader-styles';
import { visuallyHiddenSx } from './visually-hidden-styles';

export interface QiLoaderProps {
  variant?: QiLoaderVariant;
  caption?: string;
  active?: boolean;
}

export function QiLoader({ variant = 'inline', caption, active = true }: QiLoaderProps) {
  const [mounted, setMounted] = useState(active);

  useEffect(() => {
    if (active) {
      setMounted(true);
      return undefined;
    }
    const timer = setTimeout(() => setMounted(false), LOADER_FADE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [active]);

  if (!mounted) return null;

  return (
    <Box role="status" aria-live="polite" sx={qiLoaderSx(variant, !active)}>
      <Box sx={logoStageSx} aria-hidden>
        <Box component="img" src={assets.logoMark} alt="" sx={logoSx(variant)} />
        <Box sx={sheenSx(assets.logoMark)} />
      </Box>
      <Box sx={barTrackSx} aria-hidden>
        <Box sx={barSx} />
      </Box>
      {caption ? (
        <Typography variant="body2" color="text.secondary">
          {caption}
        </Typography>
      ) : (
        <Box component="span" sx={visuallyHiddenSx}>
          {messages.loader.label}
        </Box>
      )}
    </Box>
  );
}
