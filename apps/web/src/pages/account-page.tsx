import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { API_TOKEN_MAX_DAYS, PASSWORD_MIN_LENGTH } from '@quality-intelligence/shared/tokens';
import { NavColorPicker } from '../components/layout/nav-color-picker';
import { PageHeader } from '../components/page-header';
import { Panel, panelGridSx } from '../components/ui/panel';
import { qualityMessages } from '../config/quality-messages';
import { formatDateTime } from '../lib/format-date';
import {
  changePassword,
  createApiToken,
  listApiTokens,
  qualityKeys,
  revokeApiToken,
} from '../lib/quality-api';
import { toastBus } from '../lib/toast-bus';
import { useAiAction } from '../lib/use-ai-action';

const text = qualityMessages.account;

export default function AccountPage() {
  return (
    <>
      <PageHeader title={text.title} subtitle={text.subtitle} />
      <Box sx={panelGridSx(380)}>
        <Panel title={text.appearanceTitle} subtitle={text.appearanceHelp}>
          <NavColorPicker />
        </Panel>
        <PasswordPanel />
        <TokensPanel />
      </Box>
    </>
  );
}

function PasswordPanel() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [touched, setTouched] = useState(false);
  const change = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      toastBus.emit(text.changed, 'success');
      setCurrent('');
      setNext('');
      setConfirm('');
      setTouched(false);
    },
  });
  const mismatch = next !== confirm;
  const short = next.length < PASSWORD_MIN_LENGTH;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (!current || short || mismatch) return;
    change.mutate({ currentPassword: current, newPassword: next });
  };

  return (
    <Panel title={text.passwordTitle}>
      <Box
        component="form"
        noValidate
        onSubmit={submit}
        sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
      >
        {change.error instanceof Error && <Alert severity="error">{change.error.message}</Alert>}
        <TextField
          label={text.current}
          type="password"
          autoComplete="current-password"
          value={current}
          onChange={(event) => setCurrent(event.target.value)}
          error={touched && !current}
          required
        />
        <TextField
          label={text.next}
          type="password"
          autoComplete="new-password"
          value={next}
          onChange={(event) => setNext(event.target.value)}
          error={touched && short}
          helperText={`At least ${PASSWORD_MIN_LENGTH} characters`}
          required
        />
        <TextField
          label={text.confirm}
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={touched && mismatch}
          helperText={touched && mismatch ? text.mismatch : undefined}
          required
        />
        <Box>
          <Button type="submit" variant="contained" disabled={change.isPending}>
            {text.passwordTitle}
          </Button>
        </Box>
      </Box>
    </Panel>
  );
}

function TokensPanel() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [days, setDays] = useState('');
  const [created, setCreated] = useState<string | null>(null);

  const { data: tokens } = useQuery({ queryKey: qualityKeys.tokens, queryFn: listApiTokens });
  const create = useMutation({
    mutationFn: createApiToken,
    onSuccess: async (token) => {
      setCreated(token.token);
      setName('');
      setDays('');
      await queryClient.invalidateQueries({ queryKey: qualityKeys.tokens });
    },
  });
  const revoke = useAiAction(revokeApiToken, {
    invalidate: [qualityKeys.tokens],
    success: text.revoked,
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    const expiresInDays = Number(days);
    create.mutate({
      name: name.trim(),
      ...(expiresInDays > 0 ? { expiresInDays: Math.min(expiresInDays, API_TOKEN_MAX_DAYS) } : {}),
    });
  };

  const active = (tokens ?? []).filter((token) => !token.revokedAt);

  return (
    <Panel title={text.tokensTitle} subtitle={text.tokensHelp}>
      {created && (
        <Alert
          severity="warning"
          action={
            <Button
              size="small"
              onClick={() => {
                void navigator.clipboard
                  ?.writeText(created)
                  .then(() => toastBus.emit(text.copied, 'success'));
              }}
            >
              {text.copy}
            </Button>
          }
          onClose={() => setCreated(null)}
        >
          <Typography variant="body2">{text.created}</Typography>
          <Typography
            variant="body2"
            component="code"
            sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}
          >
            {created}
          </Typography>
        </Alert>
      )}
      <Box
        component="form"
        noValidate
        onSubmit={submit}
        sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'flex-start' }}
      >
        <TextField
          size="small"
          label={text.tokenName}
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
          sx={{ flex: 2, minWidth: 180 }}
        />
        <TextField
          size="small"
          label={text.expiresInDays}
          value={days}
          onChange={(event) => setDays(event.target.value.replace(/\D/g, ''))}
          inputProps={{ inputMode: 'numeric' }}
          sx={{ flex: 1, minWidth: 140 }}
        />
        <Button type="submit" variant="contained" disabled={create.isPending || !name.trim()}>
          {text.create}
        </Button>
      </Box>
      {create.error instanceof Error && <Alert severity="error">{create.error.message}</Alert>}
      {active.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          {text.noTokens}
        </Typography>
      ) : (
        <List dense disablePadding>
          {active.map((token) => (
            <ListItem
              key={token.id}
              disableGutters
              secondaryAction={
                <Button
                  size="small"
                  color="error"
                  disabled={revoke.isPending}
                  onClick={() => revoke.mutate(token.id)}
                >
                  {text.revoke}
                </Button>
              }
            >
              <ListItemText
                primary={`${token.name} · ${token.prefix}…`}
                secondary={`${text.lastUsed}: ${token.lastUsedAt ? formatDateTime(token.lastUsedAt) : text.never} · ${text.expires}: ${token.expiresAt ? formatDateTime(token.expiresAt) : text.never}`}
              />
            </ListItem>
          ))}
        </List>
      )}
    </Panel>
  );
}
