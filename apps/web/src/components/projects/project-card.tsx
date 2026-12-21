import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import GroupOutlined from '@mui/icons-material/GroupOutlined';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import Add from '@mui/icons-material/Add';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import { iconSizes } from '@quality-intelligence/shared';
import {
  ENVIRONMENT_ACCENTS,
  ENVIRONMENT_LABELS,
  ENVIRONMENT_NAMES,
  type PastelKey,
} from '@quality-intelligence/shared/tokens';
import type { Environment, Project } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { qualityMessages } from '../../config/quality-messages';
import {
  environmentActionsSx,
  environmentItemSx,
  environmentListSx,
  environmentMetaSx,
  environmentNameSx,
  environmentUrlSx,
  projectBadgeSx,
  projectCardFooterSx,
  projectCardHeaderSx,
  projectCardSx,
  projectDescriptionSx,
  projectNameSx,
  projectTitleBlockSx,
} from './project-card-styles';
import { useProjectPermissions } from '../../lib/use-project-permissions';

const BADGE_LETTERS = 2;

export interface ProjectCardProps {
  project: Project;
  accent: PastelKey;
  selectedEnvironmentId: string | null;
  onSelect: (environment: Environment) => void;
  onEdit: () => void;
  onDelete: () => void;
  onManageMembers?: () => void;
  onAddEnvironment: () => void;
  onEditEnvironment: (environment: Environment) => void;
  onDeleteEnvironment: (environment: Environment) => void;
}

export function ProjectCard({
  project,
  accent,
  selectedEnvironmentId,
  onSelect,
  onEdit,
  onDelete,
  onManageMembers,
  onAddEnvironment,
  onEditEnvironment,
  onDeleteEnvironment,
}: ProjectCardProps) {
  const can = useProjectPermissions(project.id);
  const canEdit = can('projects:edit');
  const canSettings = can('projects:manage-settings');
  const canMembers = can('projects:manage-members');
  const canDelete = can('projects:delete');
  const canAddEnvironment = project.environments.length < ENVIRONMENT_NAMES.length;

  return (
    <Paper elevation={0} component="article" aria-label={project.name} sx={projectCardSx(accent)}>
      <Box sx={projectCardHeaderSx}>
        <Box sx={projectBadgeSx(accent)}>{project.name.slice(0, BADGE_LETTERS).toUpperCase()}</Box>
        <Box sx={projectTitleBlockSx}>
          <Typography variant="h5" component="h2" sx={projectNameSx}>
            {project.name}
          </Typography>
          {project.domain && <Chip label={project.domain} size="small" variant="outlined" />}
        </Box>
        {canMembers && onManageMembers && (
          <Tooltip title={qualityMessages.members.manage}>
            <IconButton onClick={onManageMembers} aria-label={qualityMessages.members.manage}>
              <GroupOutlined />
            </IconButton>
          </Tooltip>
        )}
        {canEdit && (
          <Tooltip title={messages.projects.editProject}>
            <IconButton onClick={onEdit} aria-label={messages.projects.editProject}>
              <EditOutlined />
            </IconButton>
          </Tooltip>
        )}
        {canDelete && (
          <Tooltip title={messages.projects.deleteProject}>
            <IconButton onClick={onDelete} aria-label={messages.projects.deleteProject}>
              <DeleteOutline />
            </IconButton>
          </Tooltip>
        )}
      </Box>

      {project.description && (
        <Typography variant="body2" sx={projectDescriptionSx}>
          {project.description}
        </Typography>
      )}

      {project.environments.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {messages.projects.noEnvironments}
        </Typography>
      ) : (
        <List sx={environmentListSx}>
          {project.environments.map((environment) => (
            <ListItem
              key={environment.id}
              disablePadding
              secondaryAction={
                <Box sx={environmentActionsSx}>
                  {canSettings && (
                    <IconButton
                      size="small"
                      onClick={() => onEditEnvironment(environment)}
                      aria-label={messages.projects.editEnvironment}
                    >
                      <EditOutlined fontSize="small" />
                    </IconButton>
                  )}
                  {canSettings && (
                    <IconButton
                      size="small"
                      edge="end"
                      onClick={() => onDeleteEnvironment(environment)}
                      aria-label={messages.projects.deleteEnvironment}
                    >
                      <DeleteOutline fontSize="small" />
                    </IconButton>
                  )}
                </Box>
              }
            >
              <ListItemButton
                selected={environment.id === selectedEnvironmentId}
                onClick={() => onSelect(environment)}
                sx={environmentItemSx(ENVIRONMENT_ACCENTS[environment.name])}
              >
                <ListItemText
                  primary={
                    <Box component="span" sx={environmentMetaSx}>
                      <Box component="span" sx={environmentNameSx}>
                        {ENVIRONMENT_LABELS[environment.name]}
                      </Box>
                      {environment.hasTestPassword && (
                        <Tooltip title={messages.projects.testPasswordStored}>
                          <LockOutlined sx={{ fontSize: iconSizes.xs }} />
                        </Tooltip>
                      )}
                    </Box>
                  }
                  secondary={environment.baseUrl}
                  slotProps={{ secondary: { sx: environmentUrlSx } }}
                />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      )}

      {canSettings && (
        <Box sx={projectCardFooterSx}>
          <Button
            size="small"
            startIcon={<Add />}
            onClick={onAddEnvironment}
            disabled={!canAddEnvironment}
          >
            {canAddEnvironment
              ? messages.projects.addEnvironment
              : messages.projects.allEnvironmentsAdded}
          </Button>
        </Box>
      )}
    </Paper>
  );
}
