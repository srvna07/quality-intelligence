import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { SxProps, Theme } from '@mui/material/styles';

const panelSx: SxProps<Theme> = {
  p: { xs: 2, md: 2.5 },
  borderRadius: 2,
  border: 1,
  borderColor: 'divider',
  bgcolor: 'background.paper',
  display: 'flex',
  flexDirection: 'column',
  gap: 1.5,
  minWidth: 0,
};

const headerSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 1.5,
  flexWrap: 'wrap',
};

export interface PanelProps {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  sx?: SxProps<Theme>;
}

/** The standard bordered surface used by data pages. */
export function Panel({ title, subtitle, actions, children, sx }: PanelProps) {
  return (
    <Paper elevation={0} sx={[panelSx, ...(Array.isArray(sx) ? sx : [sx])]}>
      {(title || actions) && (
        <Box sx={headerSx}>
          <Box sx={{ minWidth: 0 }}>
            {title && (
              <Typography variant="subtitle1" component="h2" fontWeight={700}>
                {title}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="body2" color="text.secondary">
                {subtitle}
              </Typography>
            )}
          </Box>
          {actions && <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>{actions}</Box>}
        </Box>
      )}
      {children}
    </Paper>
  );
}

export const panelGridSx = (min = 320): SxProps<Theme> => ({
  display: 'grid',
  gap: 2,
  gridTemplateColumns: { xs: '1fr', md: `repeat(auto-fill, minmax(${min}px, 1fr))` },
  alignItems: 'start',
});
