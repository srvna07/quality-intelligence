import { useEffect } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Add from '@mui/icons-material/Add';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { PRIORITY_LABELS, REQUIREMENT_PRIORITIES } from '@quality-intelligence/shared/tokens';
import { testCaseInputSchema } from '@quality-intelligence/shared/types';
import type { TestCase, TestCaseInput } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { applyApiFieldErrors, getApiErrorMessage } from '../../lib/form-errors';
import { updateTestCase } from '../../lib/test-design-api';
import { FormDialog } from '../form-dialog';
import { StringListField } from '../string-list-field';
import { sectionLabelSx, stepEditorRowSx } from './test-design-styles';

const OBJECTIVE_ROWS = 2;
const emptyStep = { action: '', expectedResult: '' };
const emptyData = { field: '', value: '' };

export interface TestCaseFormDialogProps {
  testCase: TestCase | null;
  onClose: () => void;
}

export function TestCaseFormDialog({ testCase, onClose }: TestCaseFormDialogProps) {
  const queryClient = useQueryClient();
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<TestCaseInput>({ resolver: zodResolver(testCaseInputSchema) });
  const steps = useFieldArray({ control, name: 'steps' });
  const testData = useFieldArray({ control, name: 'testData' });

  const {
    mutate,
    isPending,
    error,
    reset: resetMutation,
  } = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: (data: TestCaseInput) => updateTestCase(testCase?.id ?? '', data),
    onSuccess() {
      queryClient.invalidateQueries({ queryKey: ['test-cases'] });
      onClose();
    },
    onError(mutationError) {
      applyApiFieldErrors(mutationError, testCaseInputSchema, setError);
    },
  });

  useEffect(() => {
    if (!testCase) return;
    resetMutation();
    reset(testCase);
  }, [testCase, reset, resetMutation]);

  return (
    <FormDialog
      open={testCase !== null}
      title={messages.testDesign.editCase}
      isPending={isPending}
      errorMessage={getApiErrorMessage(error)}
      onClose={onClose}
      onSubmit={handleSubmit((values) => mutate(values))}
      maxWidth="lg"
    >
      <TextField
        {...register('title')}
        label={messages.testDesign.titleLabel}
        error={Boolean(errors.title)}
        helperText={errors.title?.message}
      />
      <TextField
        {...register('objective')}
        label={messages.testDesign.objectiveLabel}
        multiline
        minRows={OBJECTIVE_ROWS}
        error={Boolean(errors.objective)}
        helperText={errors.objective?.message}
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

      <Typography variant="subtitle2" sx={sectionLabelSx}>
        {messages.testDesign.steps}
      </Typography>
      {steps.fields.map((field, index) => (
        <Box key={field.id} sx={stepEditorRowSx}>
          <TextField
            {...register(`steps.${index}.action`)}
            size="small"
            label={messages.testDesign.stepAction(index + 1)}
            error={Boolean(errors.steps?.[index]?.action)}
            helperText={errors.steps?.[index]?.action?.message}
          />
          <TextField
            {...register(`steps.${index}.expectedResult`)}
            size="small"
            label={messages.testDesign.stepExpected}
            error={Boolean(errors.steps?.[index]?.expectedResult)}
            helperText={errors.steps?.[index]?.expectedResult?.message}
          />
          <IconButton
            aria-label={messages.testDesign.removeStep(index + 1)}
            onClick={() => steps.remove(index)}
            disabled={steps.fields.length === 1}
          >
            <DeleteOutline />
          </IconButton>
        </Box>
      ))}
      <Button startIcon={<Add />} onClick={() => steps.append(emptyStep)}>
        {messages.testDesign.addStep}
      </Button>

      <Typography variant="subtitle2" sx={sectionLabelSx}>
        {messages.testDesign.testData}
      </Typography>
      {testData.fields.map((field, index) => (
        <Box key={field.id} sx={stepEditorRowSx}>
          <TextField
            {...register(`testData.${index}.field`)}
            size="small"
            label={messages.testDesign.dataField}
          />
          <TextField
            {...register(`testData.${index}.value`)}
            size="small"
            label={messages.testDesign.dataValue}
          />
          <IconButton
            aria-label={messages.testDesign.removeData}
            onClick={() => testData.remove(index)}
          >
            <DeleteOutline />
          </IconButton>
        </Box>
      ))}
      <Button startIcon={<Add />} onClick={() => testData.append(emptyData)}>
        {messages.testDesign.addData}
      </Button>

      <Controller
        name="tags"
        control={control}
        render={({ field }) => (
          <StringListField
            label={messages.requirements.tagsLabel}
            value={field.value ?? []}
            onChange={field.onChange}
          />
        )}
      />
    </FormDialog>
  );
}
