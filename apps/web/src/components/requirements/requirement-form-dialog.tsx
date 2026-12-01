import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { PRIORITY_LABELS, REQUIREMENT_PRIORITIES } from '@quality-intelligence/shared/tokens';
import { requirementInputSchema } from '@quality-intelligence/shared/types';
import type { Requirement, RequirementInput } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { applyApiFieldErrors, getApiErrorMessage } from '../../lib/form-errors';
import {
  createRequirement,
  requirementsQueryKey,
  updateRequirement,
} from '../../lib/requirements-api';
import { useAppSelector } from '../../store';
import { FormDialog } from '../form-dialog';
import { StringListField } from '../string-list-field';

const DESCRIPTION_ROWS = 4;
const CRITERIA_ROWS = 5;
const DEFAULT_PRIORITY = REQUIREMENT_PRIORITIES[1];

const emptyRequirement: RequirementInput = {
  title: '',
  description: '',
  acceptanceCriteria: '',
  priority: DEFAULT_PRIORITY,
  tags: [],
};

export interface RequirementFormDialogProps {
  open: boolean;
  requirement: Requirement | null;
  onClose: () => void;
}

export function RequirementFormDialog({ open, requirement, onClose }: RequirementFormDialogProps) {
  const queryClient = useQueryClient();
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<RequirementInput>({ resolver: zodResolver(requirementInputSchema) });

  const {
    mutate,
    reset: resetMutation,
    isPending,
    error,
  } = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: (data: RequirementInput) =>
      requirement ? updateRequirement(requirement.id, data) : createRequirement(data),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: requirementsQueryKey(projectId) });
      onClose();
    },
    onError(mutationError) {
      applyApiFieldErrors(mutationError, requirementInputSchema, setError);
    },
  });

  useEffect(() => {
    if (!open) return;
    resetMutation();
    reset(requirement ?? emptyRequirement);
  }, [open, requirement, reset, resetMutation]);

  return (
    <FormDialog
      open={open}
      title={requirement ? messages.requirements.edit : messages.requirements.add}
      isPending={isPending}
      errorMessage={getApiErrorMessage(error)}
      onClose={onClose}
      onSubmit={handleSubmit((values) => mutate(values))}
      maxWidth="md"
    >
      <TextField
        {...register('title')}
        label={messages.requirements.titleLabel}
        autoFocus
        error={Boolean(errors.title)}
        helperText={errors.title?.message}
      />
      <TextField
        {...register('description')}
        label={messages.requirements.descriptionLabel}
        multiline
        minRows={DESCRIPTION_ROWS}
        error={Boolean(errors.description)}
        helperText={errors.description?.message}
      />
      <TextField
        {...register('acceptanceCriteria')}
        label={messages.requirements.criteriaLabel}
        placeholder={messages.requirements.criteriaPlaceholder}
        multiline
        minRows={CRITERIA_ROWS}
        error={Boolean(errors.acceptanceCriteria)}
        helperText={errors.acceptanceCriteria?.message}
      />
      <Controller
        name="priority"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            value={field.value ?? DEFAULT_PRIORITY}
            select
            label={messages.requirements.priorityLabel}
          >
            {REQUIREMENT_PRIORITIES.map((priority) => (
              <MenuItem key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </MenuItem>
            ))}
          </TextField>
        )}
      />
      <Controller
        name="tags"
        control={control}
        render={({ field }) => (
          <StringListField
            label={messages.requirements.tagsLabel}
            value={field.value ?? []}
            onChange={field.onChange}
            error={errors.tags?.message}
            helperText={messages.requirements.tagsHelper}
          />
        )}
      />
    </FormDialog>
  );
}
