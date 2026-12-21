import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormLabel from '@mui/material/FormLabel';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  AZURE_WORK_ITEM_TYPES,
  INTEGRATION_PROVIDER_LABELS,
  type AzureWorkItemType,
  type IntegrationProvider,
} from '@quality-intelligence/shared/tokens';
import type {
  ConnectionTestResult,
  Integration,
  RemoteContainer,
} from '@quality-intelligence/shared/types';
import { useAppSelector } from '../../store';
import {
  createIntegration,
  listContainers,
  qualityKeys,
  testIntegrationDraft,
  updateIntegration,
} from '../../lib/quality-api';
import { toastBus } from '../../lib/toast-bus';
import { FormDialog } from '../form-dialog';

const DEFAULT_AZURE_TYPES: AzureWorkItemType[] = [
  'Epic',
  'Feature',
  'User Story',
  'Product Backlog Item',
  'Task',
  'Bug',
];

const splitList = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

export interface ConnectIntegrationDialogProps {
  open: boolean;
  provider: IntegrationProvider;
  /** Edit this integration instead of creating one. */
  integration?: Integration | null;
  onClose: () => void;
}

/**
 * Connect or edit a GitHub repository or Azure DevOps project. The token is sent to the API
 * only, never stored in the browser, and is never shown again once saved.
 */
export function ConnectIntegrationDialog({
  open,
  provider,
  integration,
  onClose,
}: ConnectIntegrationDialogProps) {
  const queryClient = useQueryClient();
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const isEdit = Boolean(integration);
  const config = (integration?.config ?? {}) as Record<string, unknown>;

  const [name, setName] = useState('');
  const [token, setToken] = useState('');
  const [owner, setOwner] = useState('');
  const [repo, setRepo] = useState('');
  const [bugLabels, setBugLabels] = useState('bug');
  const [syncLabels, setSyncLabels] = useState('');
  const [organizationUrl, setOrganizationUrl] = useState('');
  const [azureProject, setAzureProject] = useState('');
  const [types, setTypes] = useState<AzureWorkItemType[]>(DEFAULT_AZURE_TYPES);
  const [areaPath, setAreaPath] = useState('');
  const [containers, setContainers] = useState<RemoteContainer[]>([]);
  const [testResult, setTestResult] = useState<ConnectionTestResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(integration?.name ?? '');
    setToken('');
    setOwner(String(config.owner ?? ''));
    setRepo(String(config.repo ?? ''));
    setBugLabels(((config.bugLabels as string[] | undefined) ?? ['bug']).join(', '));
    setSyncLabels(((config.syncLabels as string[] | undefined) ?? []).join(', '));
    setOrganizationUrl(String(config.organizationUrl ?? ''));
    setAzureProject(String(config.azureProject ?? ''));
    setTypes((config.workItemTypes as AzureWorkItemType[] | undefined) ?? DEFAULT_AZURE_TYPES);
    setAreaPath(String(config.areaPath ?? ''));
    setContainers([]);
    setTestResult(null);
    setError(null);
    // Reset only when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const providerConfig = () =>
    provider === 'github'
      ? {
          owner: owner.trim(),
          repo: repo.trim(),
          bugLabels: splitList(bugLabels),
          syncLabels: splitList(syncLabels),
        }
      : {
          organizationUrl: organizationUrl.trim(),
          azureProject: azureProject.trim(),
          workItemTypes: types,
          ...(areaPath.trim() ? { areaPath: areaPath.trim() } : {}),
        };

  const load = useMutation({
    mutationFn: () =>
      listContainers(
        provider === 'github'
          ? { provider, token }
          : { provider, token, organizationUrl: organizationUrl.trim() },
      ),
    onSuccess: (items) => {
      setContainers(items);
      setError(items.length === 0 ? 'The token cannot see any repositories or projects.' : null);
    },
    onError: (failure: unknown) =>
      setError(failure instanceof Error ? failure.message : String(failure)),
  });

  const test = useMutation({
    mutationFn: () =>
      testIntegrationDraft({ provider, token, config: providerConfig() } as Parameters<
        typeof testIntegrationDraft
      >[0]),
    onSuccess: setTestResult,
    onError: (failure: unknown) =>
      setError(failure instanceof Error ? failure.message : String(failure)),
  });

  const save = useMutation({
    mutationFn: () =>
      integration
        ? updateIntegration(integration.id, {
            name: name.trim() || undefined,
            config: providerConfig(),
            token: token.trim() || undefined,
          })
        : createIntegration({
            provider,
            name: name.trim() || undefined,
            config: providerConfig(),
            token: token.trim(),
          } as Parameters<typeof createIntegration>[0]),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: qualityKeys.integrations(projectId) });
      toastBus.emit(isEdit ? `${saved.name} updated.` : `${saved.name} connected.`, 'success');
      onClose();
    },
    onError: (failure: unknown) =>
      setError(failure instanceof Error ? failure.message : String(failure)),
  });

  const label = INTEGRATION_PROVIDER_LABELS[provider];
  const missingTarget =
    provider === 'github'
      ? !owner.trim() || !repo.trim()
      : !organizationUrl.trim() || !azureProject.trim();
  const canLoad =
    token.trim().length > 0 && (provider === 'github' || organizationUrl.trim().length > 0);

  return (
    <FormDialog
      open={open}
      title={isEdit ? `Edit ${integration?.name}` : `Connect ${label}`}
      isPending={save.isPending}
      errorMessage={error}
      onClose={onClose}
      submitLabel={isEdit ? 'Save changes' : 'Connect'}
      submitDisabled={missingTarget || (!isEdit && !token.trim())}
      maxWidth="md"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        save.mutate();
      }}
    >
      <Typography variant="body2" color="text.secondary">
        {provider === 'github'
          ? 'Use a fine-grained personal access token with read and write access to Issues and read access to Metadata for the repository. The token is encrypted on the server and never shown again.'
          : 'Use a personal access token with Work Items (Read & write) and Project and Team (Read) scopes. The token is encrypted on the server and never shown again.'}
      </Typography>

      {provider === 'azure_devops' && (
        <TextField
          label="Organization URL"
          placeholder="https://dev.azure.com/your-organization"
          value={organizationUrl}
          onChange={(event) => setOrganizationUrl(event.target.value)}
          required
          fullWidth
        />
      )}

      <TextField
        label={isEdit ? 'New token (leave empty to keep the current one)' : 'Personal access token'}
        type="password"
        autoComplete="off"
        value={token}
        onChange={(event) => setToken(event.target.value)}
        required={!isEdit}
        fullWidth
        slotProps={{ htmlInput: { spellCheck: false } }}
      />

      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button
          variant="outlined"
          onClick={() => load.mutate()}
          disabled={!canLoad || load.isPending}
        >
          {load.isPending
            ? 'Loading…'
            : provider === 'github'
              ? 'Load repositories'
              : 'Load projects'}
        </Button>
        <Button
          variant="outlined"
          onClick={() => test.mutate()}
          disabled={!token.trim() || missingTarget || test.isPending}
        >
          {test.isPending ? 'Testing…' : 'Test connection'}
        </Button>
      </Box>

      {testResult && (
        <Alert severity={testResult.ok ? 'success' : 'warning'}>
          {testResult.message}
          {testResult.permissions.length > 0 &&
            ` Permissions: ${testResult.permissions.join(', ')}.`}
        </Alert>
      )}

      {provider === 'github' ? (
        <>
          <Autocomplete
            freeSolo
            options={containers.map((item) => item.key)}
            value={owner && repo ? `${owner}/${repo}` : ''}
            onInputChange={(_, value) => {
              const [nextOwner = '', nextRepo = ''] = value.split('/');
              setOwner(nextOwner.trim());
              setRepo(nextRepo.trim());
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                label="Repository (owner/name)"
                required
                helperText="Pick a loaded repository or type owner/name"
              />
            )}
          />
          <TextField
            label="Labels for raised bugs"
            value={bugLabels}
            onChange={(event) => setBugLabels(event.target.value)}
            helperText="Comma-separated. Severity and priority labels are added automatically."
            fullWidth
          />
          <TextField
            label="Only sync issues with these labels (optional)"
            value={syncLabels}
            onChange={(event) => setSyncLabels(event.target.value)}
            helperText="Comma-separated, e.g. user story, feature. Leave empty to sync every issue."
            fullWidth
          />
        </>
      ) : (
        <>
          <Autocomplete
            freeSolo
            options={containers.map((item) => item.name)}
            value={azureProject}
            onInputChange={(_, value) => setAzureProject(value)}
            renderInput={(params) => <TextField {...params} label="Project" required />}
          />
          <Box>
            <FormLabel component="legend">Work item types to sync</FormLabel>
            <FormGroup row>
              {AZURE_WORK_ITEM_TYPES.map((type) => (
                <FormControlLabel
                  key={type}
                  label={type}
                  control={
                    <Checkbox
                      checked={types.includes(type)}
                      onChange={(event) =>
                        setTypes((current) =>
                          event.target.checked
                            ? [...current, type]
                            : current.filter((item) => item !== type),
                        )
                      }
                    />
                  }
                />
              ))}
            </FormGroup>
          </Box>
          <TextField
            label="Area path (optional)"
            value={areaPath}
            onChange={(event) => setAreaPath(event.target.value)}
            helperText="Limit sync and new bugs to one team's area, e.g. Shop\\Payments"
            fullWidth
          />
        </>
      )}

      <TextField
        label="Display name (optional)"
        value={name}
        onChange={(event) => setName(event.target.value)}
        fullWidth
      />
    </FormDialog>
  );
}
