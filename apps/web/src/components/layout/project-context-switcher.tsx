import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Tooltip from '@mui/material/Tooltip';
import SwapHoriz from '@mui/icons-material/SwapHoriz';
import {
  ENVIRONMENT_ACCENTS,
  ENVIRONMENT_LABELS,
  SELECT_PROJECT_ROUTE,
} from '@quality-intelligence/shared/tokens';
import { messages } from '../../config/messages';
import { useProjectContext } from '../../lib/use-project-context';
import { toneChipSx } from '../tone-chip-styles';
import {
  contextSwitcherLabelSx,
  contextSwitcherSx,
  environmentBadgeSx,
  switcherGroupSx,
} from './app-layout-styles';

const PRODUCTION = 'prod';

export function ProjectContextSwitcher() {
  const navigate = useNavigate();
  const { project, environment } = useProjectContext();
  if (!project || !environment) return null;
  const isProduction = environment.name === PRODUCTION;

  return (
    <Box sx={switcherGroupSx}>
      <Tooltip title={environment.baseUrl}>
        <Chip
          size="small"
          label={ENVIRONMENT_LABELS[environment.name]}
          color={isProduction ? 'warning' : 'default'}
          aria-label={messages.layout.environmentBadge(ENVIRONMENT_LABELS[environment.name])}
          sx={isProduction ? environmentBadgeSx : toneChipSx(ENVIRONMENT_ACCENTS[environment.name])}
        />
      </Tooltip>
      <Tooltip title={messages.projects.switchContext} describeChild>
        <Button
          startIcon={<SwapHoriz />}
          onClick={() => navigate(SELECT_PROJECT_ROUTE)}
          sx={contextSwitcherSx}
        >
          <Box component="span" sx={contextSwitcherLabelSx}>
            {project.name}
          </Box>
        </Button>
      </Tooltip>
    </Box>
  );
}
