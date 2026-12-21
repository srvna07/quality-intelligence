import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Toolbar from '@mui/material/Toolbar';
import Typography from '@mui/material/Typography';
import Add from '@mui/icons-material/Add';
import { DASHBOARD_ROUTE, PASTEL_KEYS, PERMISSIONS } from '@quality-intelligence/shared/tokens';
import type { Environment, Project } from '@quality-intelligence/shared/types';
import { EmptyStateCard } from '../components/empty-state-card';
import { AppTopBar } from '../components/layout/app-top-bar';
import { PlayfulBackground } from '../components/playful-background';
import { DeleteTargetDialog, type DeleteTarget } from '../components/projects/delete-target-dialog';
import { EnvironmentFormDialog } from '../components/projects/environment-form-dialog';
import { MembersDialog } from '../components/projects/members-dialog';
import { ProjectCard } from '../components/projects/project-card';
import { ProjectFormDialog } from '../components/projects/project-form-dialog';
import type { RedirectState } from '../components/protected-route';
import { LoadErrorAlert } from '../components/load-error-alert';
import { QiLoader } from '../components/qi-loader';
import { messages } from '../config/messages';
import { qualityMessages } from '../config/quality-messages';
import { listProjects, projectsQueryKey } from '../lib/projects-api';
import { useAppDispatch, useAppSelector, useAuthUser } from '../store';
import { selectProjectContext } from '../store/slices/project-context-slice';
import {
  projectGridSx,
  selectContentSx,
  selectHeaderSx,
  selectPageSx,
  selectTitleSx,
} from './select-project-page-styles';

interface ProjectDialogState {
  project: Project | null;
}

interface EnvironmentDialogState {
  project: Project;
  environment: Environment | null;
}

export default function SelectProjectPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { can } = useAuthUser();
  const canManage = can(PERMISSIONS.projectsManage);
  const canDelete = can(PERMISSIONS.projectsDelete);
  const selectedEnvironmentId = useAppSelector((state) => state.projectContext.environmentId);
  const [projectDialog, setProjectDialog] = useState<ProjectDialogState | null>(null);
  const [environmentDialog, setEnvironmentDialog] = useState<EnvironmentDialogState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [membersProject, setMembersProject] = useState<Project | null>(null);
  const {
    data: projects,
    isPending,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: projectsQueryKey,
    queryFn: listProjects,
  });

  const redirectTo = (location.state as RedirectState | null)?.from?.pathname ?? DASHBOARD_ROUTE;

  const choose = (environment: Environment) => {
    dispatch(
      selectProjectContext({ projectId: environment.projectId, environmentId: environment.id }),
    );
    navigate(redirectTo, { replace: true });
  };

  return (
    <Box sx={selectPageSx}>
      <PlayfulBackground />
      <AppTopBar />
      <Toolbar />
      <Box component="main" sx={selectContentSx}>
        <Box sx={selectHeaderSx}>
          <Box>
            <Typography variant="h2" component="h1" sx={selectTitleSx}>
              {messages.projects.title}
            </Typography>
            <Typography color="text.secondary">{messages.projects.subtitle}</Typography>
          </Box>
          {canManage && (
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => setProjectDialog({ project: null })}
            >
              {messages.projects.newProject}
            </Button>
          )}
        </Box>

        {isPending && <QiLoader caption={messages.loader.projects} />}
        {isError && (
          <LoadErrorAlert
            message={messages.projects.loadError}
            onRetry={refetch}
            isRetrying={isFetching}
          />
        )}
        {projects?.length === 0 && (
          <EmptyStateCard
            title={canManage ? messages.projects.emptyTitle : qualityMessages.members.noAccessTitle}
            message={canManage ? messages.projects.emptyMessage : qualityMessages.members.noAccess}
            accent={PASTEL_KEYS[0]}
          />
        )}
        {projects && projects.length > 0 && (
          <Box sx={projectGridSx}>
            {projects.map((project, index) => (
              <ProjectCard
                key={project.id}
                project={project}
                accent={PASTEL_KEYS[index % PASTEL_KEYS.length]}
                selectedEnvironmentId={selectedEnvironmentId}
                onSelect={choose}
                onEdit={() => setProjectDialog({ project })}
                onAddEnvironment={() => setEnvironmentDialog({ project, environment: null })}
                onEditEnvironment={(environment) => setEnvironmentDialog({ project, environment })}
                onDelete={() => setDeleteTarget({ kind: 'project', project })}
                onManageMembers={() => setMembersProject(project)}
                canManage={canManage}
                canDelete={canDelete}
                onDeleteEnvironment={(environment) =>
                  setDeleteTarget({ kind: 'environment', project, environment })
                }
              />
            ))}
          </Box>
        )}
      </Box>

      <ProjectFormDialog
        open={projectDialog !== null}
        project={projectDialog?.project ?? null}
        onClose={() => setProjectDialog(null)}
        onSaved={() => setProjectDialog(null)}
      />
      <DeleteTargetDialog target={deleteTarget} onClose={() => setDeleteTarget(null)} />
      <MembersDialog project={membersProject} onClose={() => setMembersProject(null)} />
      {environmentDialog && (
        <EnvironmentFormDialog
          open
          project={environmentDialog.project}
          environment={environmentDialog.environment}
          onClose={() => setEnvironmentDialog(null)}
          onSaved={() => setEnvironmentDialog(null)}
        />
      )}
    </Box>
  );
}
