import { Link as RouterLink, useLocation } from 'react-router-dom';
import Breadcrumbs from '@mui/material/Breadcrumbs';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import NavigateNext from '@mui/icons-material/NavigateNext';
import { SELECT_PROJECT_ROUTE } from '@quality-intelligence/shared/tokens';
import { messages } from '../../config/messages';
import { navEntries } from '../../config/nav-config';
import { useProjectContext } from '../../lib/use-project-context';
import { breadcrumbsSx } from './app-layout-styles';

export function AppBreadcrumbs() {
  const { pathname } = useLocation();
  const { project } = useProjectContext();
  const section = navEntries.find((entry) => pathname.startsWith(entry.route));
  const isDetail = section !== undefined && pathname !== section.route;

  return (
    <Breadcrumbs
      aria-label={messages.layout.breadcrumbs}
      separator={<NavigateNext fontSize="small" />}
      sx={breadcrumbsSx}
    >
      <Link component={RouterLink} to={SELECT_PROJECT_ROUTE} underline="hover" color="inherit">
        {project?.name ?? messages.layout.projects}
      </Link>
      {section &&
        (isDetail ? (
          <Link component={RouterLink} to={section.route} underline="hover" color="inherit">
            {section.label}
          </Link>
        ) : (
          <Typography color="text.primary" aria-current="page">
            {section.label}
          </Typography>
        ))}
      {isDetail && (
        <Typography color="text.primary" aria-current="page">
          {messages.layout.details}
        </Typography>
      )}
    </Breadcrumbs>
  );
}
