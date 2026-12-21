import type { ReactNode } from 'react';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import Logout from '@mui/icons-material/Logout';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import { Link as RouterLink } from 'react-router-dom';
import { ACCOUNT_ROUTE, BRAND_NAME } from '@quality-intelligence/shared/tokens';
import { qualityMessages } from '../../config/quality-messages';
import { assets } from '../../config/assets';
import { messages } from '../../config/messages';
import { useSignOut } from '../../lib/use-sign-out';
import { useColorMode } from '../../theme/color-mode';
import {
  topBarActionsSx,
  topBarBrandSx,
  topBarLogoSx,
  topBarSx,
  topBarToolbarSx,
} from './app-layout-styles';

export interface AppTopBarProps {
  leading?: ReactNode;
  trailing?: ReactNode;
}

export function AppTopBar({ leading, trailing }: AppTopBarProps) {
  const signOut = useSignOut();
  const { mode, toggle } = useColorMode();
  const modeLabel = mode === 'dark' ? messages.layout.lightMode : messages.layout.darkMode;

  return (
    <AppBar position="fixed" sx={topBarSx}>
      <Toolbar sx={topBarToolbarSx}>
        <Box sx={topBarBrandSx}>
          {leading}
          <Box component="img" src={assets.logoMark} alt={BRAND_NAME} sx={topBarLogoSx} />
        </Box>
        <Box sx={topBarActionsSx}>
          {trailing}
          <Tooltip title={modeLabel}>
            <IconButton aria-label={modeLabel} onClick={toggle}>
              {mode === 'dark' ? <LightModeOutlined /> : <DarkModeOutlined />}
            </IconButton>
          </Tooltip>
          <Tooltip title={qualityMessages.account.title}>
            <IconButton
              component={RouterLink}
              to={ACCOUNT_ROUTE}
              aria-label={qualityMessages.account.title}
            >
              <ManageAccountsOutlined />
            </IconButton>
          </Tooltip>
          <Button variant="outlined" startIcon={<Logout />} onClick={signOut}>
            {messages.layout.signOut}
          </Button>
        </Box>
      </Toolbar>
    </AppBar>
  );
}
