import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import {
  GITHUB_ISSUE_STATES,
  INTEGRATION_SYNC_MAX_ITEMS,
  type GithubIssueState,
} from '@quality-intelligence/shared/tokens';
import type { Integration, SyncResult } from '@quality-intelligence/shared/types';
import { useAppSelector } from '../../store';
import { qualityKeys, syncIntegration } from '../../lib/quality-api';
import { requirementsQueryKey } from '../../lib/requirements-api';
import { FormDialog } from '../form-dialog';

const STATE_LABELS: Record<GithubIssueState, string> = {
  open: 'Open items only',
  closed: 'Closed items only',
  all: 'Open and closed',
};

export function SyncDialog({
  integration,
  onClose,
}: {
  integration: Integration | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const [state, setState] = useState<GithubIssueState>('open');
  const [since, setSince] = useState('');
  const [ids, setIds] = useState('');
  const [includeComments, setIncludeComments] = useState(true);
  const [maxItems, setMaxItems] = useState(200);
  const [result, setResult] = useState<SyncResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setResult(null);
    setError(null);
  }, [integration]);

  const sync = useMutation({
    mutationFn: () => {
      const parsedIds = ids
        .split(/[\s,]+/)
        .map((value) => Number(value.replace('#', '')))
        .filter((value) => Number.isInteger(value) && value > 0);
      return syncIntegration(integration!.id, {
        state,
        since: since ? new Date(since) : undefined,
        ids: parsedIds.length ? parsedIds : undefined,
        includeComments,
        maxItems,
      });
    },
    onSuccess: async (summary) => {
      setResult(summary);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: qualityKeys.integrations(projectId) }),
        queryClient.invalidateQueries({ queryKey: requirementsQueryKey(projectId) }),
        queryClient.invalidateQueries({ queryKey: qualityKeys.traceability(projectId) }),
      ]);
    },
    onError: (failure: unknown) =>
      setError(failure instanceof Error ? failure.message : String(failure)),
  });

  const itemLabel = integration?.provider === 'github' ? 'issue numbers' : 'work item IDs';

  return (
    <FormDialog
      open={integration !== null}
      title={`Sync work items from ${integration?.name ?? ''}`}
      isPending={sync.isPending}
      errorMessage={error}
      onClose={onClose}
      submitLabel={result ? 'Sync again' : 'Sync now'}
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        sync.mutate();
      }}
    >
      {result && (
        <Alert severity="success">
          Fetched {result.fetched}: {result.created} new, {result.updated} updated
          {result.skipped > 0 && `, ${result.skipped} skipped (other types or not found)`}.
          {result.truncated &&
            ' More items matched; raise the limit or narrow the filters to get the rest.'}
        </Alert>
      )}
      <TextField
        select
        label="Items"
        value={state}
        onChange={(event) => setState(event.target.value as GithubIssueState)}
      >
        {GITHUB_ISSUE_STATES.map((value) => (
          <MenuItem key={value} value={value}>
            {STATE_LABELS[value]}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Changed since (optional)"
        type="date"
        value={since}
        onChange={(event) => setSince(event.target.value)}
        slotProps={{ inputLabel: { shrink: true } }}
      />
      <TextField
        label={`Specific ${itemLabel} (optional)`}
        value={ids}
        onChange={(event) => setIds(event.target.value)}
        helperText="Comma-separated. When given, only these are fetched and the filters above are ignored."
      />
      <TextField
        label="Maximum items"
        type="number"
        value={maxItems}
        onChange={(event) =>
          setMaxItems(
            Math.min(INTEGRATION_SYNC_MAX_ITEMS, Math.max(1, Number(event.target.value) || 1)),
          )
        }
        slotProps={{ htmlInput: { min: 1, max: INTEGRATION_SYNC_MAX_ITEMS } }}
      />
      <FormControlLabel
        control={
          <Checkbox
            checked={includeComments}
            onChange={(event) => setIncludeComments(event.target.checked)}
          />
        }
        label="Include comments (slower, but gives the AI more context)"
      />
    </FormDialog>
  );
}
