import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import { messages } from '../config/messages';

const pageLoaderSx = {
  minHeight: '100vh',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  bgcolor: 'background.default',
};

export function PageLoader() {
  return (
    <Box sx={pageLoaderSx} role="status" aria-label={messages.common.loading}>
      <CircularProgress />
    </Box>
  );
}
