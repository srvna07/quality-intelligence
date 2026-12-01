import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import { pageLoaderSx } from './page-loader-styles';

export function PageLoader() {
  return (
    <Box sx={pageLoaderSx} role="status">
      <CircularProgress />
    </Box>
  );
}
