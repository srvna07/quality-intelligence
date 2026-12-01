import { Suspense, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { PageLoader } from '../page-loader';
import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Toolbar from '@mui/material/Toolbar';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import MenuOpen from '@mui/icons-material/MenuOpen';
import MenuIcon from '@mui/icons-material/Menu';
import { messages } from '../../config/messages';
import { PlayfulBackground } from '../playful-background';
import { AppBreadcrumbs } from './app-breadcrumbs';
import { AppSidebar } from './app-sidebar';
import { AppTopBar } from './app-top-bar';
import { ProjectContextSwitcher } from './project-context-switcher';
import { contentInnerSx, contentSx, layoutRootSx } from './app-layout-styles';

export function AppLayout() {
  const theme = useTheme();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down('md'));
  const [isCollapsed, setIsCollapsed] = useState(false);
  const collapsed = isSmallScreen || isCollapsed;

  return (
    <Box sx={layoutRootSx}>
      <AppTopBar
        leading={
          !isSmallScreen && (
            <IconButton
              edge="start"
              onClick={() => setIsCollapsed((current) => !current)}
              aria-label={
                isCollapsed ? messages.layout.expandSidebar : messages.layout.collapseSidebar
              }
            >
              {isCollapsed ? <MenuIcon /> : <MenuOpen />}
            </IconButton>
          )
        }
        trailing={<ProjectContextSwitcher />}
      />
      <AppSidebar collapsed={collapsed} />
      <Box component="main" sx={contentSx}>
        <PlayfulBackground />
        <Toolbar />
        <Box sx={contentInnerSx}>
          <AppBreadcrumbs />
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </Box>
      </Box>
    </Box>
  );
}
