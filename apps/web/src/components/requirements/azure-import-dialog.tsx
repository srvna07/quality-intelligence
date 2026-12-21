import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import CloudDownloadOutlined from '@mui/icons-material/CloudDownloadOutlined';
import { iconSizes } from '@quality-intelligence/shared';
import { AZURE_DEFAULT_WIQL } from '@quality-intelligence/shared/tokens';
import { azureConnectionInputSchema, azureImportSchema } from '@quality-intelligence/shared/types';
import type {
  AzureConnectionInput,
  AzureImportInput,
  AzureImportResult,
} from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { applyApiFieldErrors, getApiErrorMessage } from '../../lib/form-errors';
import {
  azureConnectionQueryKey,
  getAzureConnection,
  importFromAzure,
  requirementsQueryKey,
  saveAzureConnection,
} from '../../lib/requirements-api';
import { useAppSelector, useAuthUser } from '../../store';
import { formDialogPaperSx } from '../form-dialog-styles';
import {
  azureActionsSx,
  azureSectionSx,
  azureSectionTitleSx,
  azureTitleRowSx,
} from './azure-import-dialog-styles';

type ImportMode = AzureImportInput['mode'];

const WIQL_ROWS = 4;
const ID_SEPARATOR = /[\s,;]+/;

const buildImportInput = (mode: ImportMode, idsText: string, wiql: string) =>
  azureImportSchema.safeParse(
    mode === 'ids' ? { mode, ids: idsText.split(ID_SEPARATOR).filter(Boolean) } : { mode, wiql },
  );

export interface AzureImportDialogProps {
  open: boolean;
  onClose: () => void;
}

export function AzureImportDialog({ open, onClose }: AzureImportDialogProps) {
  const queryClient = useQueryClient();
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const { can } = useAuthUser();
  const canManage = can('integrations:configure') && can('azure-devops:manage');
  const [mode, setMode] = useState<ImportMode>('ids');
  const [idsText, setIdsText] = useState('');
  const [wiql, setWiql] = useState(AZURE_DEFAULT_WIQL);
  const [inputError, setInputError] = useState<string | null>(null);
  const [result, setResult] = useState<AzureImportResult | null>(null);

  const { data: connection, isPending: isLoadingConnection } = useQuery({
    queryKey: azureConnectionQueryKey(projectId),
    queryFn: getAzureConnection,
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<AzureConnectionInput>({ resolver: zodResolver(azureConnectionInputSchema) });

  useEffect(() => {
    if (!open) return;
    reset({
      organizationUrl: connection?.organizationUrl ?? '',
      azureProject: connection?.azureProject ?? '',
      pat: '',
    });
    setResult(null);
    setInputError(null);
  }, [open, connection, reset]);

  const saveConnection = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: saveAzureConnection,
    onSuccess(saved) {
      queryClient.setQueryData(azureConnectionQueryKey(projectId), saved);
    },
    onError(mutationError) {
      applyApiFieldErrors(mutationError, azureConnectionInputSchema, setError);
    },
  });

  const runImport = useMutation({
    meta: { successMessage: messages.toasts.imported },
    mutationFn: importFromAzure,
    onSuccess(imported) {
      setResult(imported);
      queryClient.invalidateQueries({ queryKey: requirementsQueryKey(projectId) });
    },
  });

  const startImport = () => {
    setResult(null);
    const parsed = buildImportInput(mode, idsText, wiql);
    if (!parsed.success) {
      setInputError(parsed.error.issues[0]?.message ?? messages.errors.unexpected);
      return;
    }
    setInputError(null);
    runImport.mutate(parsed.data);
  };

  const connectionError = getApiErrorMessage(saveConnection.error);
  const importError = inputError ?? getApiErrorMessage(runImport.error);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      slotProps={{ paper: { sx: formDialogPaperSx } }}
    >
      <DialogTitle>{messages.requirements.azureTitle}</DialogTitle>
      <DialogContent>
        <Box
          component="form"
          noValidate
          onSubmit={handleSubmit((values) => saveConnection.mutate(values))}
          sx={azureSectionSx}
        >
          <Box sx={azureTitleRowSx}>
            <Typography variant="subtitle2" sx={azureSectionTitleSx}>
              {messages.requirements.azureConnection}
            </Typography>
            {connection && (
              <Chip size="small" color="success" label={messages.requirements.azureConnected} />
            )}
          </Box>
          {!canManage && <Alert severity="info">{messages.requirements.azureManagedByLeads}</Alert>}
          {connectionError && <Alert severity="error">{connectionError}</Alert>}
          <TextField
            {...register('organizationUrl')}
            size="small"
            label={messages.requirements.azureOrgLabel}
            placeholder={messages.requirements.azureOrgPlaceholder}
            error={Boolean(errors.organizationUrl)}
            helperText={errors.organizationUrl?.message}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            {...register('azureProject')}
            size="small"
            label={messages.requirements.azureProjectLabel}
            error={Boolean(errors.azureProject)}
            helperText={errors.azureProject?.message}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            {...register('pat')}
            size="small"
            type="password"
            autoComplete="new-password"
            label={messages.requirements.azurePatLabel}
            error={Boolean(errors.pat)}
            helperText={
              errors.pat?.message ??
              (connection?.hasPat
                ? messages.requirements.azurePatKeep
                : messages.requirements.azurePatHelper)
            }
          />
          <Box sx={azureActionsSx}>
            <Button
              type="submit"
              variant="outlined"
              disabled={!canManage || saveConnection.isPending || isLoadingConnection}
            >
              {saveConnection.isPending
                ? messages.common.saving
                : messages.requirements.azureSaveConnection}
            </Button>
          </Box>
        </Box>

        <Box sx={azureSectionSx}>
          <Typography variant="subtitle2" sx={azureSectionTitleSx}>
            {messages.requirements.azureImport}
          </Typography>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={mode}
            onChange={(_event, value: ImportMode | null) => value && setMode(value)}
          >
            <ToggleButton value="ids">{messages.requirements.azureByIds}</ToggleButton>
            <ToggleButton value="query">{messages.requirements.azureByQuery}</ToggleButton>
          </ToggleButtonGroup>
          {mode === 'ids' ? (
            <TextField
              size="small"
              value={idsText}
              onChange={(event) => setIdsText(event.target.value)}
              label={messages.requirements.azureIdsLabel}
              placeholder={messages.requirements.azureIdsPlaceholder}
              disabled={!connection}
            />
          ) : (
            <TextField
              size="small"
              value={wiql}
              onChange={(event) => setWiql(event.target.value)}
              label={messages.requirements.azureWiqlLabel}
              multiline
              minRows={WIQL_ROWS}
              disabled={!connection}
            />
          )}
          {importError && <Alert severity="error">{importError}</Alert>}
          {result && (
            <Alert severity="success">
              {messages.requirements.azureImported(result.created, result.updated, result.skipped)}
            </Alert>
          )}
          <Box sx={azureActionsSx}>
            <Button
              variant="contained"
              onClick={startImport}
              disabled={!connection || runImport.isPending}
              startIcon={
                runImport.isPending ? (
                  <CircularProgress size={iconSizes.sm} color="inherit" />
                ) : (
                  <CloudDownloadOutlined />
                )
              }
            >
              {runImport.isPending
                ? messages.requirements.azureImporting
                : messages.requirements.azureImportButton}
            </Button>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{messages.common.close}</Button>
      </DialogActions>
    </Dialog>
  );
}
