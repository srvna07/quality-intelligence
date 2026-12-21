import { NavLink, matchPath, useLocation } from 'react-router-dom';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Drawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import ListSubheader from '@mui/material/ListSubheader';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import { NAV_SECTIONS } from '@quality-intelligence/shared/tokens';
import { messages } from '../../config/messages';
import { navEntries } from '../../config/nav-config';
import { useAuthUser } from '../../store';
import {
  navChipSx,
  navIconTileSx,
  navItemButtonSx,
  navItemTextSx,
  navListSx,
  navSectionSx,
  sidebarSx,
} from './app-layout-styles';

export interface AppSidebarProps {
  collapsed: boolean;
}

export function AppSidebar({ collapsed }: AppSidebarProps) {
  const { pathname } = useLocation();
  const { can } = useAuthUser();
  const visibleEntries = navEntries.filter((entry) => !entry.permission || can(entry.permission));
  const sections = NAV_SECTIONS.map((section) => ({
    label: section.label,
    entries: visibleEntries.filter((entry) => entry.section === section.label),
  })).filter((section) => section.entries.length > 0);

  return (
    <Drawer variant="permanent" sx={sidebarSx(collapsed)}>
      <Toolbar />
      <Box component="nav" aria-label={messages.layout.navigationLabel}>
        {sections.map((section) => (
          <List
            key={section.label}
            sx={navListSx}
            aria-label={section.label}
            subheader={
              collapsed ? undefined : (
                <ListSubheader disableSticky sx={navSectionSx}>
                  {section.label}
                </ListSubheader>
              )
            }
          >
            {section.entries.map(({ key, label, route, chip, accent, icon: Icon }) => (
              <ListItem key={key} disablePadding>
                <Tooltip title={label} placement="right" disableHoverListener={!collapsed}>
                  <ListItemButton
                    component={NavLink}
                    to={route}
                    selected={matchPath({ path: route, end: false }, pathname) !== null}
                    aria-label={collapsed ? label : undefined}
                    sx={navItemButtonSx(collapsed, accent)}
                  >
                    <ListItemIcon>
                      <Box className="nav-icon-tile" sx={navIconTileSx(accent)}>
                        <Icon fontSize="small" />
                      </Box>
                    </ListItemIcon>
                    {!collapsed && <ListItemText primary={label} sx={navItemTextSx} />}
                    {!collapsed && chip && (
                      <Chip label={chip.label} color={chip.color} size="small" sx={navChipSx} />
                    )}
                  </ListItemButton>
                </Tooltip>
              </ListItem>
            ))}
          </List>
        ))}
      </Box>
    </Drawer>
  );
}
