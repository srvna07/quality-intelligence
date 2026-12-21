import { useEffect, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { adminRoute } from '@quality-intelligence/shared/tokens';
import type { Organization } from '@quality-intelligence/shared/types';
import { LoadErrorAlert } from '../load-error-alert';
import { adminMessages } from '../../config/admin-messages';
import { messages } from '../../config/messages';
import { getOrganizationSummary, rbacKeys, updateOrganization } from '../../lib/rbac-api';
import { useAuthUser } from '../../store';
import { useAdminAction } from './use-admin-action';

const text = adminMessages.organization;
const panelSx = { p: 3, borderRadius: 3, border: 1, borderColor: 'divider' } as const;

export function OrganizationSection() {
  const { can } = useAuthUser();
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: rbacKeys.summary,
    queryFn: getOrganizationSummary,
  });

  if (isPending) return <Skeleton variant="rounded" height={320} />;
  if (isError || !data) {
    return (
      <LoadErrorAlert message={adminMessages.loadError} onRetry={refetch} isRetrying={isFetching} />
    );
  }
  const stats = [
    [text.stats.active, data.employees.active],
    [text.stats.suspended, data.employees.suspended],
    [text.stats.deactivated, data.employees.deactivated],
    [text.stats.invitations, data.pendingInvitations],
    [text.stats.projects, data.projects],
    [text.stats.roles, data.roles],
  ] as const;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {!data.emailConfigured && (
        <Alert
          severity="warning"
          action={
            can('email-settings:manage') ? (
              <Button component={RouterLink} to={adminRoute('email')} size="small">
                {text.setUpEmail}
              </Button>
            ) : undefined
          }
        >
          {text.emailMissing}
        </Alert>
      )}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(6, 1fr)' },
          gap: 2,
        }}
      >
        {stats.map(([label, value]) => (
          <Paper key={label} elevation={0} sx={panelSx}>
            <Typography variant="h5">{value}</Typography>
            <Typography variant="body2" color="text.secondary">
              {label}
            </Typography>
          </Paper>
        ))}
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        {[
          [text.owners, data.owners],
          [text.administrators, data.administrators],
        ].map(([label, people]) => (
          <Paper key={label as string} elevation={0} sx={panelSx}>
            <Typography variant="subtitle1" gutterBottom>
              {label as string}
            </Typography>
            {(people as typeof data.owners).length === 0 && (
              <Typography color="text.secondary">{adminMessages.none}</Typography>
            )}
            {(people as typeof data.owners).map((person) => (
              <Typography key={person.id} variant="body2">
                {person.name} · {person.email}
              </Typography>
            ))}
          </Paper>
        ))}
      </Box>
      <OrganizationForm organization={data.organization} editable={can('organisation:manage')} />
    </Box>
  );
}

function OrganizationForm({
  organization,
  editable,
}: {
  organization: Organization;
  editable: boolean;
}) {
  const [form, setForm] = useState(() => toForm(organization));
  useEffect(() => setForm(toForm(organization)), [organization]);
  const save = useAdminAction(updateOrganization);
  const set = (key: keyof typeof form) => (value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate({
      name: form.name,
      logoUrl: form.logoUrl,
      description: form.description,
      website: form.website,
      settings: {
        invitationTtlHours: Number(form.ttl),
        allowedEmailDomains: form.domains
          .split(',')
          .map((domain) => domain.trim().toLowerCase())
          .filter(Boolean),
        requireProjectOnInvite: form.requireProject,
      },
    });
  };

  return (
    <Paper component="form" onSubmit={submit} elevation={0} sx={panelSx} noValidate>
      <Typography variant="subtitle1" gutterBottom>
        {text.detailsTitle}
      </Typography>
      <Box
        sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2, mb: 3 }}
      >
        <TextField
          label={text.name}
          value={form.name}
          onChange={(e) => set('name')(e.target.value)}
          required
          disabled={!editable}
        />
        <TextField
          label={text.website}
          value={form.website}
          onChange={(e) => set('website')(e.target.value)}
          disabled={!editable}
        />
        <TextField
          label={text.logoUrl}
          value={form.logoUrl}
          onChange={(e) => set('logoUrl')(e.target.value)}
          disabled={!editable}
        />
        <TextField
          label={text.description}
          value={form.description}
          onChange={(e) => set('description')(e.target.value)}
          disabled={!editable}
          multiline
        />
      </Box>
      <Typography variant="subtitle1" gutterBottom>
        {text.policiesTitle}
      </Typography>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 2fr' }, gap: 2 }}>
        <TextField
          label={text.ttl}
          type="number"
          value={form.ttl}
          onChange={(e) => set('ttl')(e.target.value)}
          slotProps={{ htmlInput: { min: 1, max: 720 } }}
          disabled={!editable}
        />
        <TextField
          label={text.domains}
          helperText={text.domainsHelper}
          value={form.domains}
          onChange={(e) => set('domains')(e.target.value)}
          disabled={!editable}
        />
      </Box>
      <FormControlLabel
        control={
          <Checkbox
            checked={form.requireProject}
            onChange={(e) => set('requireProject')(e.target.checked)}
            disabled={!editable}
          />
        }
        label={text.requireProject}
      />
      {editable && (
        <Box sx={{ mt: 2 }}>
          <Button type="submit" variant="contained" disabled={save.isPending || !form.name.trim()}>
            {messages.common.save}
          </Button>
        </Box>
      )}
    </Paper>
  );
}

function toForm(organization: Organization) {
  return {
    name: organization.name,
    logoUrl: organization.logoUrl ?? '',
    description: organization.description ?? '',
    website: organization.website ?? '',
    ttl: String(organization.settings.invitationTtlHours),
    domains: organization.settings.allowedEmailDomains.join(', '),
    requireProject: organization.settings.requireProjectOnInvite,
  };
}
