import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  GMAIL_SMTP_DEFAULTS,
  SMTP_SECURITY_LABELS,
  SMTP_SECURITY_MODES,
  type SmtpSecurityMode,
} from '@quality-intelligence/shared/tokens';
import type { EmailSettings, EmailTestResult } from '@quality-intelligence/shared/types';
import { LoadErrorAlert } from '../load-error-alert';
import { ToneChip } from '../ui/tone-chip';
import { adminMessages } from '../../config/admin-messages';
import { formatDateTime } from '../../lib/format-date';
import {
  getEmailSettings,
  listEmailDeliveries,
  rbacKeys,
  saveEmailSettings,
  sendTestEmail,
} from '../../lib/rbac-api';
import { toastBus } from '../../lib/toast-bus';
import { useAuthUser } from '../../store';
import { tableContainerSx } from '../../pages/list-page-styles';
import { useAdminAction } from './use-admin-action';

const text = adminMessages.email;
const panelSx = { p: 3, borderRadius: 3, border: 1, borderColor: 'divider' } as const;

const toForm = (settings: EmailSettings | undefined) => ({
  host: settings?.host ?? '',
  port: String(settings?.port ?? GMAIL_SMTP_DEFAULTS.port),
  security: (settings?.security ?? GMAIL_SMTP_DEFAULTS.security) as SmtpSecurityMode,
  username: settings?.username ?? '',
  password: '',
  fromEmail: settings?.fromEmail ?? '',
  fromName: settings?.fromName ?? '',
});

/** SMTP configuration (Gmail or any provider), a test send, and the delivery log. */
export function EmailSection() {
  const { user } = useAuthUser();
  const settings = useQuery({ queryKey: rbacKeys.email, queryFn: getEmailSettings });
  const deliveries = useQuery({ queryKey: rbacKeys.deliveries, queryFn: listEmailDeliveries });
  const [form, setForm] = useState(() => toForm(undefined));
  const [testTo, setTestTo] = useState(user?.email ?? '');
  useEffect(() => {
    if (settings.data) setForm(toForm(settings.data));
  }, [settings.data]);
  const save = useAdminAction(() =>
    saveEmailSettings({ ...form, port: Number(form.port), password: form.password || undefined }),
  );
  const test = useAdminAction(
    () => sendTestEmail(testTo),
    (result: EmailTestResult) => {
      if (!result.delivered) toastBus.emit(text.testFailed(result.error ?? ''), 'error');
      return result.delivered ? text.testSent : '';
    },
  );
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const needsPassword = !settings.data?.hasPassword && !form.password;
  const invalid =
    !form.host.trim() ||
    !form.username.trim() ||
    !form.fromEmail.includes('@') ||
    !form.fromName.trim() ||
    needsPassword;

  if (settings.isPending) return <Skeleton variant="rounded" height={320} />;
  if (settings.isError) {
    return (
      <LoadErrorAlert
        message={adminMessages.loadError}
        onRetry={settings.refetch}
        isRetrying={settings.isFetching}
      />
    );
  }

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!invalid) save.mutate(undefined);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Paper component="form" onSubmit={submit} noValidate elevation={0} sx={panelSx}>
        <Box
          sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 1 }}
        >
          <Typography variant="subtitle1">{text.title}</Typography>
          <ToneChip
            label={
              settings.data.configured
                ? settings.data.lastTestStatus === 'failed'
                  ? text.testFailed('')
                  : (settings.data.host ?? '')
                : text.notConfigured
            }
            accent={
              settings.data.configured
                ? settings.data.lastTestStatus === 'failed'
                  ? 'rose'
                  : 'mint'
                : 'sky'
            }
          />
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {text.subtitle}
        </Typography>
        <Button
          size="small"
          sx={{ mb: 2 }}
          onClick={() =>
            setForm((current) => ({
              ...current,
              host: GMAIL_SMTP_DEFAULTS.host,
              port: String(GMAIL_SMTP_DEFAULTS.port),
              security: GMAIL_SMTP_DEFAULTS.security,
            }))
          }
        >
          {text.gmailPreset}
        </Button>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '2fr 1fr 1fr' },
            gap: 2,
            mb: 2,
          }}
        >
          <TextField
            label={text.host}
            value={form.host}
            onChange={(e) => set('host')(e.target.value)}
            required
          />
          <TextField
            label={text.port}
            type="number"
            value={form.port}
            onChange={(e) => set('port')(e.target.value)}
            required
          />
          <TextField
            select
            label={text.security}
            value={form.security}
            onChange={(e) => set('security')(e.target.value)}
          >
            {SMTP_SECURITY_MODES.map((mode) => (
              <MenuItem key={mode} value={mode}>
                {SMTP_SECURITY_LABELS[mode]}
              </MenuItem>
            ))}
          </TextField>
        </Box>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
          <TextField
            label={text.username}
            helperText={text.usernameHelper}
            value={form.username}
            onChange={(e) => set('username')(e.target.value)}
            required
            autoComplete="off"
          />
          <TextField
            label={text.password}
            type="password"
            autoComplete="new-password"
            helperText={settings.data.hasPassword ? text.passwordSaved : text.passwordHelper}
            value={form.password}
            onChange={(e) => set('password')(e.target.value)}
            required={!settings.data.hasPassword}
          />
          <TextField
            label={text.fromEmail}
            type="email"
            value={form.fromEmail}
            onChange={(e) => set('fromEmail')(e.target.value)}
            required
          />
          <TextField
            label={text.fromName}
            value={form.fromName}
            onChange={(e) => set('fromName')(e.target.value)}
            required
          />
        </Box>
        {save.error instanceof Error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {save.error.message}
          </Alert>
        )}
        <Box sx={{ mt: 2 }}>
          <Button type="submit" variant="contained" disabled={invalid || save.isPending}>
            {text.save}
          </Button>
        </Box>
      </Paper>
      {settings.data.configured && (
        <Paper elevation={0} sx={panelSx}>
          <Typography variant="subtitle1" gutterBottom>
            {text.testTitle}
          </Typography>
          {settings.data.lastTestAt && (
            <Typography variant="body2" color="text.secondary" gutterBottom>
              {text.lastTest}: {formatDateTime(settings.data.lastTestAt)} ·{' '}
              {settings.data.lastTestStatus === 'sent'
                ? adminMessages.invitations.delivered
                : settings.data.lastTestError}
            </Typography>
          )}
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <TextField
              size="small"
              label={text.testTo}
              type="email"
              value={testTo}
              onChange={(e) => setTestTo(e.target.value)}
            />
            <Button
              variant="outlined"
              disabled={!testTo.includes('@') || test.isPending}
              onClick={() => test.mutate(undefined)}
            >
              {text.test}
            </Button>
          </Box>
        </Paper>
      )}
      <Box>
        <Typography variant="subtitle1" gutterBottom>
          {text.deliveriesTitle}
        </Typography>
        {deliveries.data?.length === 0 && (
          <Typography color="text.secondary">{text.noDeliveries}</Typography>
        )}
        {deliveries.data && deliveries.data.length > 0 && (
          <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
            <Table size="small" aria-label={text.deliveriesLabel}>
              <TableHead>
                <TableRow>
                  <TableCell>{text.columns.when}</TableCell>
                  <TableCell>{text.columns.to}</TableCell>
                  <TableCell>{text.columns.subject}</TableCell>
                  <TableCell>{text.columns.status}</TableCell>
                  <TableCell>{text.columns.error}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {deliveries.data.map((delivery) => (
                  <TableRow key={delivery.id}>
                    <TableCell>{formatDateTime(delivery.createdAt)}</TableCell>
                    <TableCell>{delivery.to}</TableCell>
                    <TableCell>{delivery.subject}</TableCell>
                    <TableCell>
                      <ToneChip
                        label={
                          delivery.status === 'sent'
                            ? adminMessages.invitations.delivered
                            : adminMessages.invitations.failed
                        }
                        accent={delivery.status === 'sent' ? 'mint' : 'rose'}
                      />
                    </TableCell>
                    <TableCell>{delivery.error}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Box>
    </Box>
  );
}
