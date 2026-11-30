import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import {
  emptyStateBadgeSx,
  emptyStateCardSx,
  emptyStateOverlayMessageSx,
  emptyStateOverlaySx,
  emptyStatePreviewSx,
  emptyStateTitleSx,
} from './empty-state-card-styles';

export interface EmptyStateCardProps {
  title: string;
  message: string;
  accent: PastelKey;
  description?: string;
  badge?: string;
  preview?: ReactNode;
}

export function EmptyStateCard({
  title,
  message,
  accent,
  description,
  badge,
  preview,
}: EmptyStateCardProps) {
  return (
    <>
      <Typography variant="h2" component="h1" sx={emptyStateTitleSx}>
        {title}
      </Typography>
      {description && (
        <Typography variant="body1" color="text.secondary">
          {description}
        </Typography>
      )}
      <Paper elevation={0} sx={emptyStateCardSx(accent)}>
        {preview ? (
          <>
            <Box sx={emptyStatePreviewSx} aria-hidden>
              {preview}
            </Box>
            <Box sx={emptyStateOverlaySx}>
              {badge && <Chip label={badge} sx={emptyStateBadgeSx(accent)} />}
              <Typography variant="body1" sx={emptyStateOverlayMessageSx}>
                {message}
              </Typography>
            </Box>
          </>
        ) : (
          <Typography variant="body1">{message}</Typography>
        )}
      </Paper>
    </>
  );
}
