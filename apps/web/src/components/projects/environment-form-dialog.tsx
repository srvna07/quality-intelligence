import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  ENVIRONMENT_LABELS,
  ENVIRONMENT_NAMES,
  buildEnvironmentUrl,
} from '@quality-intelligence/shared/tokens';
import { environmentInputSchema } from '@quality-intelligence/shared/types';
import type { Environment, EnvironmentInput, Project } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { applyApiFieldErrors, getApiErrorMessage } from '../../lib/form-errors';
import { createEnvironment, projectsQueryKey, updateEnvironment } from '../../lib/projects-api';
import { FormDialog } from '../form-dialog';

export interface EnvironmentFormDialogProps {
  open: boolean;
  project: Project;
  environment: Environment | null;
  onClose: () => void;
  onSaved: (environment: Environment) => void;
}

export function EnvironmentFormDialog({
  open,
  project,
  environment,
  onClose,
  onSaved,
}: EnvironmentFormDialogProps) {
  const queryClient = useQueryClient();
  const projectDomain = project.domain ?? messages.projects.domainFallback;
  const usedNames = project.environments.map((item) => item.name);
  const availableNames = ENVIRONMENT_NAMES.filter(
    (name) => name === environment?.name || !usedNames.includes(name),
  );

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    watch,
    formState: { errors, dirtyFields },
  } = useForm<EnvironmentInput>({ resolver: zodResolver(environmentInputSchema) });

  const {
    mutate,
    reset: resetMutation,
    isPending,
    error,
  } = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: (data: EnvironmentInput) =>
      environment
        ? updateEnvironment(project.id, environment.id, data)
        : createEnvironment(project.id, data),
    onSuccess(saved) {
      queryClient.invalidateQueries({ queryKey: projectsQueryKey });
      onSaved(saved);
    },
    onError(mutationError) {
      applyApiFieldErrors(mutationError, environmentInputSchema, setError);
    },
  });

  const firstAvailable = availableNames[0];
  useEffect(() => {
    if (!open) return;
    resetMutation();
    if (environment) {
      reset({
        name: environment.name,
        baseUrl: environment.baseUrl,
        testUsername: environment.testUsername ?? '',
        testPassword: '',
        clearTestPassword: false,
      });
      return;
    }
    if (!firstAvailable) return;
    reset({
      name: firstAvailable,
      baseUrl: buildEnvironmentUrl(firstAvailable, projectDomain),
      testUsername: '',
      testPassword: '',
      clearTestPassword: false,
    });
  }, [open, environment, firstAvailable, projectDomain, reset, resetMutation]);

  const name = watch('name');
  useEffect(() => {
    if (!environment && name && !dirtyFields.baseUrl) {
      setValue('baseUrl', buildEnvironmentUrl(name, projectDomain));
    }
  }, [name, environment, projectDomain, dirtyFields.baseUrl, setValue]);

  const clearPassword = watch('clearTestPassword');

  return (
    <FormDialog
      open={open}
      title={environment ? messages.projects.editEnvironment : messages.projects.addEnvironment}
      isPending={isPending}
      errorMessage={getApiErrorMessage(error)}
      onClose={onClose}
      onSubmit={handleSubmit((values) => mutate(values))}
    >
      <Controller
        name="name"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            value={field.value ?? ''}
            select
            label={messages.projects.environmentLabel}
            error={Boolean(errors.name)}
            helperText={errors.name?.message}
          >
            {availableNames.map((option) => (
              <MenuItem key={option} value={option}>
                {ENVIRONMENT_LABELS[option]}
              </MenuItem>
            ))}
          </TextField>
        )}
      />
      <TextField
        {...register('baseUrl')}
        label={messages.projects.baseUrlLabel}
        error={Boolean(errors.baseUrl)}
        helperText={errors.baseUrl?.message}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <Typography variant="body2" color="text.secondary">
        {messages.projects.credentialsHint}
      </Typography>
      <TextField
        {...register('testUsername')}
        label={messages.projects.testUsernameLabel}
        autoComplete="off"
        error={Boolean(errors.testUsername)}
        helperText={errors.testUsername?.message}
      />
      <TextField
        {...register('testPassword')}
        type="password"
        label={messages.projects.testPasswordLabel}
        autoComplete="new-password"
        disabled={Boolean(clearPassword)}
        error={Boolean(errors.testPassword)}
        helperText={
          errors.testPassword?.message ??
          (environment?.hasTestPassword ? messages.projects.testPasswordKeep : undefined)
        }
      />
      {environment?.hasTestPassword && (
        <Controller
          name="clearTestPassword"
          control={control}
          render={({ field }) => (
            <FormControlLabel
              control={
                <Checkbox
                  checked={Boolean(field.value)}
                  onChange={(event) => field.onChange(event.target.checked)}
                />
              }
              label={messages.projects.clearTestPassword}
            />
          )}
        />
      )}
    </FormDialog>
  );
}
