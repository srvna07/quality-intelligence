import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import Logout from '@mui/icons-material/Logout';
import MenuOpen from '@mui/icons-material/MenuOpen';
import MenuIcon from '@mui/icons-material/Menu';
import { BRAND_NAME } from '@quality-intelligence/shared/tokens';
import { assets } from '../../config/assets';
import { messages } from '../../config/messages';
import { useSignOut } from '../../lib/use-sign-out';
import { PlayfulBackground } from '../playful-background';
import { AppSidebar } from './app-sidebar';
import {
  contentInnerSx,
  contentSx,
  layoutRootSx,
  topBarBrandSx,
  topBarLogoSx,
  topBarSx,
  topBarToolbarSx,
} from './app-layout-styles';

export function AppLayout() {
  const theme = useTheme();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down('md'));
  const [isCollapsed, setIsCollapsed] = useState(false);
  const signOut = useSignOut();
  const collapsed = isSmallScreen || isCollapsed;

  return (
    <Box sx={layoutRootSx}>
      <AppBar position="fixed" sx={topBarSx}>
        <Toolbar sx={topBarToolbarSx}>
          <Box sx={topBarBrandSx}>
            {!isSmallScreen && (
              <IconButton
                edge="start"
                onClick={() => setIsCollapsed((current) => !current)}
                aria-label={
                  isCollapsed ? messages.layout.expandSidebar : messages.layout.collapseSidebar
                }
              >
                {isCollapsed ? <MenuIcon /> : <MenuOpen />}
              </IconButton>
            )}
            <Box component="img" src={assets.logoMark} alt={BRAND_NAME} sx={topBarLogoSx} />
          </Box>
          <Button variant="outlined" startIcon={<Logout />} onClick={signOut}>
            {messages.layout.signOut}
          </Button>
        </Toolbar>
      </AppBar>
      <AppSidebar collapsed={collapsed} />
      <Box component="main" sx={contentSx}>
        <PlayfulBackground />
        <Toolbar />
        <Box sx={contentInnerSx}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
}
