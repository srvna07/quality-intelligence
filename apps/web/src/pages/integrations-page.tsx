import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Link from '@mui/material/Link';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddOutlined from '@mui/icons-material/AddOutlined';
import {
  INTEGRATION_PROVIDER_LABELS,
  INTEGRATION_STATUS_ACCENTS,
  INTEGRATION_STATUS_LABELS,
  NAV_ACCENTS,
  NAV_LABELS,
  PERMISSIONS,
  type IntegrationProvider,
} from '@quality-intelligence/shared/tokens';
import type { Integration } from '@quality-intelligence/shared/types';
import { ConfirmDialog } from '../components/confirm-dialog';
import { EmptyStateCard } from '../components/empty-state-card';
import { FormDialog } from '../components/form-dialog';
import { ConnectIntegrationDialog } from '../components/integrations/connect-integration-dialog';
import { SyncDialog } from '../components/integrations/sync-dialog';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { Panel, panelGridSx } from '../components/ui/panel';
import { ToneChip } from '../components/ui/tone-chip';
import { messages } from '../config/messages';
import { qualityMessages } from '../config/quality-messages';
import { formatDateTime } from '../lib/format-date';
import {
  deleteIntegration,
  disconnectIntegration,
  listIntegrations,
  qualityKeys,
  reconnectIntegration,
  testIntegration,
} from '../lib/quality-api';
import { useAiAction } from '../lib/use-ai-action';
import { useAppSelector, useAuthUser } from '../store';

const text = qualityMessages.integrations;
const PROVIDERS: IntegrationProvider[] = ['github', 'azure_devops'];

interface ConnectState {
  provider: IntegrationProvider;
  integration: Integration | null;
}

export default function IntegrationsPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const { can } = useAuthUser();
  const canManage = can(PERMISSIONS.projectsManage);
  const queryClient = useQueryClient();
  const key = qualityKeys.integrations(projectId);

  const [connect, setConnect] = useState<ConnectState | null>(null);
  const [syncing, setSyncing] = useState<Integration | null>(null);
  const [removing, setRemoving] = useState<Integration | null>(null);
  const [reconnecting, setReconnecting] = useState<Integration | null>(null);
  const [reconnectToken, setReconnectToken] = useState('');

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: key,
    queryFn: listIntegrations,
    enabled: Boolean(projectId),
  });

  const invalidate = [key];
  const test = useAiAction(testIntegration, {
    invalidate,
    success: (result) => result.message,
  });
  const disconnect = useAiAction(disconnectIntegration, {
    invalidate,
    success: text.disconnected,
  });
  const reconnect = useAiAction(
    ({ id, token }: { id: string; token: string }) => reconnectIntegration(id, token),
    { invalidate, success: text.reconnected },
  );
  const remove = useMutation({
    mutationFn: deleteIntegration,
    onSuccess: async () => {
      setRemoving(null);
      await queryClient.invalidateQueries({ queryKey: key });
    },
  });

  const actions = canManage
    ? PROVIDERS.map((provider) => (
        <Button
          key={provider}
          variant={provider === 'github' ? 'contained' : 'outlined'}
          startIcon={<AddOutlined />}
          onClick={() => setConnect({ provider, integration: null })}
        >
          {text.connect(INTEGRATION_PROVIDER_LABELS[provider])}
        </Button>
      ))
    : undefined;

  return (
    <>
      <PageHeader title={NAV_LABELS.integrations} subtitle={text.subtitle} actions={actions} />
      {!canManage && (
        <Alert severity="info" sx={{ mb: 2 }}>
          {text.readOnly}
        </Alert>
      )}
      {isPending && <Skeleton variant="rounded" height={200} />}
      {isError && (
        <LoadErrorAlert message={text.loadError} onRetry={refetch} isRetrying={isFetching} />
      )}
      {data?.length === 0 && (
        <EmptyStateCard
          title={text.emptyTitle}
          message={messages.placeholders.integrations}
          description={text.emptyDescription}
          accent={NAV_ACCENTS.integrations}
        />
      )}
      {data && data.length > 0 && (
        <Box sx={panelGridSx(360)}>
          {data.map((integration) => (
            <IntegrationCard
              key={integration.id}
              integration={integration}
              canManage={canManage}
              busy={test.isPending || disconnect.isPending || reconnect.isPending}
              onTest={() => test.mutate(integration.id)}
              onSync={() => setSyncing(integration)}
              onEdit={() => setConnect({ provider: integration.provider, integration })}
              onDisconnect={() => disconnect.mutate(integration.id)}
              onReconnect={() => {
                setReconnectToken('');
                setReconnecting(integration);
              }}
              onRemove={() => setRemoving(integration)}
            />
          ))}
        </Box>
      )}

      {connect && (
        <ConnectIntegrationDialog
          open
          provider={connect.provider}
          integration={connect.integration}
          onClose={() => setConnect(null)}
        />
      )}
      <SyncDialog integration={syncing} onClose={() => setSyncing(null)} />
      <FormDialog
        open={Boolean(reconnecting)}
        title={text.reconnectTitle(reconnecting?.name ?? '')}
        submitLabel={text.reconnect}
        isPending={reconnect.isPending}
        errorMessage={null}
        onClose={() => setReconnecting(null)}
        onSubmit={(event) => {
          event.preventDefault();
          if (!reconnecting || !reconnectToken.trim()) return;
          reconnect.mutate(
            { id: reconnecting.id, token: reconnectToken.trim() },
            { onSuccess: () => setReconnecting(null) },
          );
        }}
      >
        <Typography variant="body2" color="text.secondary">
          {text.reconnectHelp}
        </Typography>
        <TextField
          label={text.token}
          type="password"
          autoComplete="off"
          value={reconnectToken}
          onChange={(event) => setReconnectToken(event.target.value)}
          required
          fullWidth
        />
      </FormDialog>
      <ConfirmDialog
        open={Boolean(removing)}
        title={text.removeTitle}
        message={text.removeMessage(removing?.name ?? '')}
        confirmLabel={messages.common.delete}
        isPending={remove.isPending}
        errorMessage={remove.error instanceof Error ? remove.error.message : null}
        onConfirm={() => removing && remove.mutate(removing.id)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

interface IntegrationCardProps {
  integration: Integration;
  canManage: boolean;
  busy: boolean;
  onTest: () => void;
  onSync: () => void;
  onEdit: () => void;
  onDisconnect: () => void;
  onReconnect: () => void;
  onRemove: () => void;
}

function IntegrationCard({
  integration,
  canManage,
  busy,
  onTest,
  onSync,
  onEdit,
  onDisconnect,
  onReconnect,
  onRemove,
}: IntegrationCardProps) {
  const disconnected = integration.status === 'disconnected';
  const summary = integration.lastSyncSummary;
  return (
    <Panel
      title={integration.name}
      subtitle={`${INTEGRATION_PROVIDER_LABELS[integration.provider]} · ${integration.externalKey}`}
      actions={
        <ToneChip
          label={INTEGRATION_STATUS_LABELS[integration.status]}
          accent={INTEGRATION_STATUS_ACCENTS[integration.status]}
        />
      }
    >
      {integration.statusMessage && integration.status !== 'connected' && (
        <Alert severity={integration.status === 'error' ? 'warning' : 'info'}>
          {integration.statusMessage}
        </Alert>
      )}
      <Box component="dl" sx={dlSx}>
        <dt>{text.account}</dt>
        <dd>{integration.accountName ?? text.unknown}</dd>
        <dt>{text.workItems}</dt>
        <dd>{integration.workItemCount}</dd>
        <dt>{text.lastSynced}</dt>
        <dd>
          {integration.lastSyncedAt ? formatDateTime(integration.lastSyncedAt) : text.never}
          {summary && ` · ${text.syncSummary(summary.created, summary.updated)}`}
        </dd>
        <dt>{text.lastChecked}</dt>
        <dd>
          {integration.lastCheckedAt ? formatDateTime(integration.lastCheckedAt) : text.never}
        </dd>
      </Box>
      {integration.webUrl && (
        <Link href={integration.webUrl} target="_blank" rel="noopener noreferrer">
          {text.openRemote(INTEGRATION_PROVIDER_LABELS[integration.provider])}
        </Link>
      )}
      {canManage && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {disconnected ? (
            <Button size="small" variant="contained" onClick={onReconnect}>
              {text.reconnect}
            </Button>
          ) : (
            <>
              <Button size="small" variant="contained" onClick={onSync}>
                {text.sync}
              </Button>
              <Button size="small" onClick={onTest} disabled={busy}>
                {text.test}
              </Button>
              <Button size="small" onClick={onEdit}>
                {messages.common.edit}
              </Button>
              <Button size="small" onClick={onDisconnect} disabled={busy}>
                {text.disconnect}
              </Button>
            </>
          )}
          <Button size="small" color="error" onClick={onRemove}>
            {messages.common.delete}
          </Button>
        </Box>
      )}
    </Panel>
  );
}

const dlSx = {
  display: 'grid',
  gridTemplateColumns: 'max-content 1fr',
  columnGap: 2,
  rowGap: 0.5,
  m: 0,
  '& dt': { color: 'text.secondary', typography: 'body2' },
  '& dd': { m: 0, typography: 'body2', minWidth: 0, overflowWrap: 'anywhere' },
};
