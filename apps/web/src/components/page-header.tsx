import { useEffect, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { BRAND_NAME } from '@quality-intelligence/shared/tokens';
import { pageHeaderActionsSx, pageHeaderSx, pageTitleSx } from './page-header-styles';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  useEffect(() => {
    document.title = `${title} · ${BRAND_NAME}`;
  }, [title]);

  return (
    <Box sx={pageHeaderSx}>
      <Box>
        <Typography variant="h2" component="h1" sx={pageTitleSx}>
          {title}
        </Typography>
        {subtitle && <Typography color="text.secondary">{subtitle}</Typography>}
      </Box>
      {actions && <Box sx={pageHeaderActionsSx}>{actions}</Box>}
    </Box>
  );
}
