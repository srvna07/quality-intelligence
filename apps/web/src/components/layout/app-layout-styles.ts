import { alpha } from '@mui/material/styles';
import type { SxProps, Theme } from '@mui/material/styles';
import type { PastelKey } from '@quality-intelligence/shared/tokens';
import { fontWeights, radii } from '@quality-intelligence/shared';
import type { NavTone } from '../../theme/nav-tone';

const SIDEBAR_EXPANDED_WIDTH = 280;
const SIDEBAR_COLLAPSED_WIDTH = 76;
const NAV_ITEM_MIN_HEIGHT = 48;
const NAV_ICON_TILE_SIZE = 34;
const TOP_BAR_LOGO_HEIGHT = 40;
const CONTENT_MAX_WIDTH = 1440;
const CONTEXT_SWITCHER_MAX_WIDTH_SM = 160;
const CONTEXT_SWITCHER_MAX_WIDTH_MD = 360;
const GLASS_OPACITY = 0.78;
const GLASS_BLUR_PX = 16;
const DEEP_NAV_HOVER_OPACITY = 0.2;
const BOUNCE_EASING = 'cubic-bezier(0.34, 1.56, 0.64, 1)';

const glassBackground = (theme: Theme) => alpha(theme.palette.background.paper, GLASS_OPACITY);

export const layoutRootSx: SxProps<Theme> = {
  display: 'flex',
  minHeight: '100vh',
  bgcolor: 'background.default',
};

export const topBarSx: SxProps<Theme> = {
  zIndex: (theme) => theme.zIndex.drawer + 1,
  bgcolor: glassBackground,
  backdropFilter: `blur(${GLASS_BLUR_PX}px)`,
  color: 'text.primary',
  borderBottom: 1,
  borderColor: 'divider',
};

export const topBarToolbarSx: SxProps<Theme> = {
  justifyContent: 'space-between',
  gap: 2,
};

export const topBarBrandSx: SxProps<Theme> = {
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
};

export const topBarActionsSx: SxProps<Theme> = {
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  gap: 1.5,
};

export const contextSwitcherSx: SxProps<Theme> = {
  bgcolor: 'pastel.lavender.light',
  color: 'pastel.lavender.dark',
  fontWeight: fontWeights.semiBold,
  maxWidth: { xs: CONTEXT_SWITCHER_MAX_WIDTH_SM, md: CONTEXT_SWITCHER_MAX_WIDTH_MD },
  minWidth: 0,
  display: { xs: 'none', sm: 'inline-flex' },
  '&:hover': {
    bgcolor: 'pastel.lavender.main',
  },
};

export const topBarLogoSx: SxProps<Theme> = {
  display: 'block',
  height: TOP_BAR_LOGO_HEIGHT,
  width: 'auto',
  bgcolor: 'transparent',
  transition: `transform 0.35s ${BOUNCE_EASING}`,
  '&:hover': {
    transform: 'rotate(-8deg) scale(1.08)',
  },
};

export const sidebarSx = (collapsed: boolean, tone: NavTone): SxProps<Theme> => {
  const width = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_EXPANDED_WIDTH;
  return {
    width,
    flexShrink: 0,
    transition: (theme) => theme.transitions.create('width'),
    '& .MuiDrawer-paper': {
      width,
      boxSizing: 'border-box',
      overflowX: 'hidden',
      backgroundColor: tone.background,
      ...(tone.isDeep && { colorScheme: 'dark' }),
      borderRight: 1,
      borderColor: 'divider',
      transition: (theme: Theme) => theme.transitions.create('width'),
    },
  };
};

export const sidebarTopSpacerSx: SxProps<Theme> = {
  position: 'sticky',
  top: 0,
  zIndex: 1,
  flexShrink: 0,
  bgcolor: 'background.paper',
};

export const navListSx: SxProps<Theme> = {
  px: 1.5,
  py: 0.75,
  display: 'flex',
  flexDirection: 'column',
  gap: 0.25,
};

export const navSectionSx = (tone: NavTone): SxProps<Theme> => ({
  bgcolor: 'transparent',
  lineHeight: 2.25,
  px: 1,
  fontSize: '0.7rem',
  fontWeight: 700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color: tone.text,
});

export const navIconTileSx = (accent: PastelKey): SxProps<Theme> => ({
  display: 'grid',
  placeItems: 'center',
  width: NAV_ICON_TILE_SIZE,
  height: NAV_ICON_TILE_SIZE,
  borderRadius: `${radii.sm + 2}px`,
  bgcolor: `pastel.${accent}.main`,
  color: `pastel.${accent}.dark`,
  transition: `transform 0.35s ${BOUNCE_EASING}, background-color 0.25s ease, color 0.25s ease`,
});

export const navItemButtonSx = (
  collapsed: boolean,
  accent: PastelKey,
  tone: NavTone,
): SxProps<Theme> => ({
  borderRadius: `${radii.md}px`,
  minHeight: NAV_ITEM_MIN_HEIGHT,
  px: 1.25,
  justifyContent: collapsed ? 'center' : 'flex-start',
  color: tone.text,
  transition: `background-color 0.25s ease, color 0.25s ease, transform 0.25s ${BOUNCE_EASING}`,
  '& .MuiListItemIcon-root': {
    minWidth: 0,
    mr: collapsed ? 0 : 1.75,
  },
  '&:hover': {
    bgcolor: tone.isDeep
      ? (theme) => alpha(theme.palette.common.black, DEEP_NAV_HOVER_OPACITY)
      : `pastel.${accent}.light`,
    color: tone.isDeep ? tone.text : 'text.primary',
    transform: collapsed ? 'none' : 'translateX(3px)',
  },
  '&:hover .nav-icon-tile': {
    transform: 'rotate(-10deg) scale(1.1)',
  },
  '&:active': {
    transform: 'scale(0.97)',
  },
  '&.Mui-selected, &.Mui-selected:hover': {
    bgcolor: tone.isDeep || accent === tone.color ? 'background.paper' : `pastel.${accent}.main`,
    color: `pastel.${accent}.dark`,
  },
  '&.Mui-selected .nav-icon-tile': {
    bgcolor: `pastel.${accent}.dark`,
    color: 'common.white',
  },
  '&.Mui-selected .MuiListItemText-primary': {
    fontWeight: fontWeights.bold,
  },
});

export const navItemTextSx: SxProps<Theme> = {
  my: 0,
  '& .MuiListItemText-primary': {
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
};

export const navChipSx: SxProps<Theme> = {
  ml: 1,
  flexShrink: 0,
  fontWeight: fontWeights.semiBold,
  bgcolor: 'pastel.lemon.main',
  color: 'pastel.lemon.dark',
};

export const contentSx: SxProps<Theme> = {
  position: 'relative',
  flexGrow: 1,
  minWidth: 0,
};

export const contentInnerSx: SxProps<Theme> = {
  position: 'relative',
  zIndex: 1,
  maxWidth: CONTENT_MAX_WIDTH,
  mx: 'auto',
  px: { xs: 2.5, md: 5 },
  py: 5,
};

export const contextSwitcherLabelSx: SxProps<Theme> = {
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

export const switcherGroupSx: SxProps<Theme> = {
  display: { xs: 'none', sm: 'flex' },
  minWidth: 0,
  alignItems: 'center',
  gap: 1,
};

export const environmentBadgeSx: SxProps<Theme> = {
  fontWeight: fontWeights.bold,
};

export const breadcrumbsSx: SxProps<Theme> = {
  mb: 2,
};
