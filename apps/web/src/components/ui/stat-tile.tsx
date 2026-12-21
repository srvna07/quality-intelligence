import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import type { PastelKey } from '@quality-intelligence/shared/tokens';

export interface StatTileProps {
  label: string;
  value: string | number;
  accent: PastelKey;
  /** 0 to 100; draws a bar under the value. */
  progress?: number | null;
  hint?: string;
}

export function StatTile({ label, value, accent, progress, hint }: StatTileProps) {
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: 2,
        border: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        borderTop: 4,
        borderTopColor: `pastel.${accent}.dark`,
        minWidth: 0,
      }}
    >
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography component="p" sx={{ fontSize: 28, fontWeight: 800, lineHeight: 1.2, mt: 0.5 }}>
        {value}
      </Typography>
      {typeof progress === 'number' && (
        <LinearProgress
          variant="determinate"
          value={progress}
          aria-label={`${label}: ${progress}%`}
          sx={{
            mt: 1,
            height: 6,
            borderRadius: 3,
            bgcolor: `pastel.${accent}.light`,
            '& .MuiLinearProgress-bar': { bgcolor: `pastel.${accent}.dark` },
          }}
        />
      )}
      {hint && (
        <Typography variant="caption" color="text.secondary">
          {hint}
        </Typography>
      )}
    </Box>
  );
}

export const statGridSx = {
  display: 'grid',
  gap: 2,
  gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' },
} as const;
