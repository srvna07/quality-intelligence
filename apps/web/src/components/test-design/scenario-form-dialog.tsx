import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import {
  PRIORITY_LABELS,
  REQUIREMENT_PRIORITIES,
  SCENARIO_TYPE_LABELS,
  SCENARIO_TYPES,
} from '@quality-intelligence/shared/tokens';
import { testScenarioInputSchema } from '@quality-intelligence/shared/types';
import type { TestScenario, TestScenarioInput } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { applyApiFieldErrors, getApiErrorMessage } from '../../lib/form-errors';
import { updateScenario } from '../../lib/test-design-api';
import { FormDialog } from '../form-dialog';
import { StringListField } from '../string-list-field';

const DESCRIPTION_ROWS = 3;

export interface ScenarioFormDialogProps {
  scenario: TestScenario | null;
  onClose: () => void;
}

export function ScenarioFormDialog({ scenario, onClose }: ScenarioFormDialogProps) {
  const queryClient = useQueryClient();
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<TestScenarioInput>({ resolver: zodResolver(testScenarioInputSchema) });

  const {
    mutate,
    isPending,
    error,
    reset: resetMutation,
  } = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: (data: TestScenarioInput) => updateScenario(scenario?.id ?? '', data),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: ['scenarios'] });
      onClose();
    },
    onError(mutationError) {
      applyApiFieldErrors(mutationError, testScenarioInputSchema, setError);
    },
  });

  useEffect(() => {
    if (!scenario) return;
    resetMutation();
    reset(scenario);
  }, [scenario, reset, resetMutation]);

  return (
    <FormDialog
      open={scenario !== null}
      title={messages.testDesign.editScenario}
      isPending={isPending}
      errorMessage={getApiErrorMessage(error)}
      onClose={onClose}
      onSubmit={handleSubmit((values) => mutate(values))}
      maxWidth="md"
    >
      <TextField
        {...register('title')}
        label={messages.testDesign.titleLabel}
        error={Boolean(errors.title)}
        helperText={errors.title?.message}
      />
      <TextField
        {...register('description')}
        label={messages.testDesign.descriptionLabel}
        multiline
        minRows={DESCRIPTION_ROWS}
        error={Boolean(errors.description)}
        helperText={errors.description?.message}
      />
      <Controller
        name="type"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            value={field.value ?? ''}
            select
            label={messages.testDesign.typeLabel}
          >
            {SCENARIO_TYPES.map((type) => (
              <MenuItem key={type} value={type}>
                {SCENARIO_TYPE_LABELS[type]}
              </MenuItem>
            ))}
          </TextField>
        )}
      />
      <Controller
        name="priority"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            value={field.value ?? ''}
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
        name="preconditions"
        control={control}
        render={({ field }) => (
          <StringListField
            label={messages.testDesign.preconditions}
            value={field.value ?? []}
            onChange={field.onChange}
          />
        )}
      />
      <Controller
        name="coveredCriteria"
        control={control}
        render={({ field }) => (
          <StringListField
            label={messages.testDesign.coveredCriteria}
            value={field.value ?? []}
            onChange={field.onChange}
          />
        )}
      />
    </FormDialog>
  );
}
