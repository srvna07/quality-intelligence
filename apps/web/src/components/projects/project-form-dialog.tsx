import { useEffect } from 'react';
import { FormProvider, useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import TextField from '@mui/material/TextField';
import { ENVIRONMENT_NAMES, buildEnvironmentUrl } from '@quality-intelligence/shared/tokens';
import { projectCreateSchema, projectInputSchema } from '@quality-intelligence/shared/types';
import type { Project, ProjectCreateInput } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { applyApiFieldErrors, getApiErrorMessage } from '../../lib/form-errors';
import { createProject, projectsQueryKey, updateProject } from '../../lib/projects-api';
import { FormDialog } from '../form-dialog';
import { EnvironmentPicker } from './environment-picker';

const DESCRIPTION_ROWS = 2;
const DEFAULT_ENVIRONMENT = ENVIRONMENT_NAMES[0];

const emptyProject: ProjectCreateInput = {
  name: '',
  domain: '',
  description: '',
  environments: [
    {
      name: DEFAULT_ENVIRONMENT,
      baseUrl: buildEnvironmentUrl(DEFAULT_ENVIRONMENT, messages.projects.domainFallback),
      testUsername: '',
      testPassword: '',
    },
  ],
};

export interface ProjectFormDialogProps {
  open: boolean;
  project: Project | null;
  onClose: () => void;
  onSaved: (project: Project) => void;
}

export function ProjectFormDialog({ open, project, onClose, onSaved }: ProjectFormDialogProps) {
  const queryClient = useQueryClient();
  const isCreate = project === null;
  const form = useForm<ProjectCreateInput>({
    // Editing validates only the project fields; the environments array is create-only.
    resolver: (isCreate
      ? zodResolver(projectCreateSchema)
      : zodResolver(projectInputSchema)) as Resolver<ProjectCreateInput>,
  });
  const {
    register,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors },
  } = form;

  const {
    mutate,
    reset: resetMutation,
    isPending,
    error,
  } = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: ({ environments, ...data }: ProjectCreateInput) =>
      project ? updateProject(project.id, data) : createProject({ ...data, environments }),
    onSuccess(saved) {
      queryClient.invalidateQueries({ queryKey: projectsQueryKey });
      onSaved(saved);
    },
    onError(mutationError) {
      applyApiFieldErrors(mutationError, projectCreateSchema, setError);
    },
  });

  useEffect(() => {
    if (!open) return;
    resetMutation();
    reset(
      project
        ? {
            ...project,
            domain: project.domain ?? '',
            description: project.description ?? '',
            environments: [],
          }
        : emptyProject,
    );
  }, [open, project, reset, resetMutation]);

  const domain = watch('domain');

  return (
    <FormDialog
      open={open}
      title={isCreate ? messages.projects.newProject : messages.projects.editProject}
      isPending={isPending}
      errorMessage={getApiErrorMessage(error)}
      onClose={onClose}
      onSubmit={handleSubmit((values) => mutate(values))}
      submitLabel={isCreate ? messages.projects.createProject : messages.common.save}
      maxWidth={isCreate ? 'md' : 'sm'}
    >
      <TextField
        {...register('name')}
        label={messages.projects.nameLabel}
        autoFocus
        error={Boolean(errors.name)}
        helperText={errors.name?.message}
      />
      <TextField
        {...register('domain')}
        label={messages.projects.domainLabel}
        placeholder={messages.projects.domainPlaceholder}
        error={Boolean(errors.domain)}
        helperText={errors.domain?.message ?? messages.projects.domainHelper}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        {...register('description')}
        label={messages.projects.descriptionLabel}
        multiline
        minRows={DESCRIPTION_ROWS}
        error={Boolean(errors.description)}
        helperText={errors.description?.message}
      />
      {isCreate && (
        <FormProvider {...form}>
          <EnvironmentPicker domain={domain ?? ''} />
        </FormProvider>
      )}
    </FormDialog>
  );
}
