import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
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
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import ForwardToInboxOutlined from '@mui/icons-material/ForwardToInboxOutlined';
import {
  INVITATION_STATUS_LABELS,
  INVITATION_STATUSES,
  type InvitationStatus,
} from '@quality-intelligence/shared/tokens';
import type {
  Invitation,
  InvitationSendResult,
  ProjectAssignment,
} from '@quality-intelligence/shared/types';
import { ConfirmDialog } from '../confirm-dialog';
import { FormDialog } from '../form-dialog';
import { LoadErrorAlert } from '../load-error-alert';
import { SearchField } from '../search-field';
import { ToneChip } from '../ui/tone-chip';
import { adminMessages } from '../../config/admin-messages';
import { formatDateTime } from '../../lib/format-date';
import { listProjects, projectsQueryKey } from '../../lib/projects-api';
import {
  createInvitation,
  listInvitations,
  listRoles,
  rbacKeys,
  resendInvitation,
  revokeInvitation,
} from '../../lib/rbac-api';
import { toastBus } from '../../lib/toast-bus';
import { useDebouncedValue } from '../../lib/use-debounced-value';
import { useAuthUser } from '../../store';
import { tableContainerSx } from '../../pages/list-page-styles';
import { ProjectAssignmentsField } from './project-assignments-field';
import { useAdminAction } from './use-admin-action';

const text = adminMessages.invitations;
const STATUS_ACCENTS = {
  pending: 'lemon',
  accepted: 'mint',
  expired: 'sky',
  revoked: 'rose',
} as const;

/** Tells the admin whether the email went out; the invitation is kept either way. */
const reportSend = (result: InvitationSendResult) => {
  if (!result.delivered) toastBus.emit(text.savedNotSent(result.deliveryError ?? ''), 'warning');
  return result.delivered ? text.sent : '';
};

export function InvitationsSection({
  inviteOpen,
  onInviteChange,
}: {
  inviteOpen: boolean;
  onInviteChange: (open: boolean) => void;
}) {
  const { can } = useAuthUser();
  const [status, setStatus] = useState<InvitationStatus | ''>('');
  const [search, setSearch] = useState('');
  const [revoking, setRevoking] = useState<Invitation | null>(null);
  const debounced = useDebouncedValue(search, 300);
  const query = { status: status || undefined, search: debounced || undefined };
  const invitations = useQuery({
    queryKey: rbacKeys.invitations(query),
    queryFn: () => listInvitations(query),
  });
  const resend = useAdminAction(
    (invitation: Invitation) => resendInvitation(invitation.id),
    reportSend,
  );
  const revoke = useAdminAction((invitation: Invitation) => revokeInvitation(invitation.id));
  const canManage = can('invitations:manage');

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <SearchField value={search} onChange={setSearch} placeholder={text.search} />
        <TextField
          select
          size="small"
          label={text.columns.status}
          value={status}
          onChange={(event) => setStatus(event.target.value as InvitationStatus | '')}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">{text.allStatuses}</MenuItem>
          {INVITATION_STATUSES.map((value) => (
            <MenuItem key={value} value={value}>
              {INVITATION_STATUS_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
        <Box sx={{ flex: 1 }} />
        <Button
          variant="contained"
          startIcon={<ForwardToInboxOutlined />}
          onClick={() => onInviteChange(true)}
        >
          {text.invite}
        </Button>
      </Box>
      {invitations.isPending && <Skeleton variant="rounded" height={240} />}
      {invitations.isError && (
        <LoadErrorAlert
          message={adminMessages.loadError}
          onRetry={invitations.refetch}
          isRetrying={invitations.isFetching}
        />
      )}
      {invitations.data && (
        <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
          <Table size="small" aria-label={text.tableLabel}>
            <TableHead>
              <TableRow>
                <TableCell>{text.columns.email}</TableCell>
                <TableCell>{text.columns.role}</TableCell>
                <TableCell>{text.columns.projects}</TableCell>
                <TableCell>{text.columns.status}</TableCell>
                <TableCell>{text.columns.expires}</TableCell>
                <TableCell>{text.columns.delivery}</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {invitations.data.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7}>
                    <Typography color="text.secondary">{text.empty}</Typography>
                  </TableCell>
                </TableRow>
              )}
              {invitations.data.map((invitation) => {
                const open = invitation.status === 'pending' || invitation.status === 'expired';
                return (
                  <TableRow key={invitation.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {invitation.email}
                      </Typography>
                      {invitation.invitedBy && (
                        <Typography variant="caption" color="text.secondary">
                          {text.columns.invitedBy}: {invitation.invitedBy.name}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{invitation.orgRole.name}</TableCell>
                    <TableCell>
                      {invitation.projects
                        .map((item) => `${item.projectName} (${item.role.name})`)
                        .join(', ') || adminMessages.none}
                    </TableCell>
                    <TableCell>
                      <ToneChip
                        label={INVITATION_STATUS_LABELS[invitation.status]}
                        accent={STATUS_ACCENTS[invitation.status]}
                      />
                    </TableCell>
                    <TableCell>{formatDateTime(invitation.expiresAt)}</TableCell>
                    <TableCell>
                      {invitation.lastDelivery ? (
                        <Tooltip title={invitation.lastDelivery.error ?? ''}>
                          <span>
                            <ToneChip
                              label={
                                invitation.lastDelivery.status === 'sent'
                                  ? text.delivered
                                  : text.failed
                              }
                              accent={invitation.lastDelivery.status === 'sent' ? 'mint' : 'rose'}
                            />
                          </span>
                        </Tooltip>
                      ) : (
                        text.notSent
                      )}
                      <Typography variant="caption" color="text.secondary" display="block">
                        {text.sends(invitation.sendCount)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {canManage && open && (
                        <Button
                          size="small"
                          disabled={resend.isPending}
                          onClick={() => resend.mutate(invitation)}
                        >
                          {text.resend}
                        </Button>
                      )}
                      {canManage && invitation.status === 'pending' && (
                        <Button size="small" color="error" onClick={() => setRevoking(invitation)}>
                          {text.revoke}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {inviteOpen && <InviteDialog onClose={() => onInviteChange(false)} />}
      <ConfirmDialog
        open={Boolean(revoking)}
        title={text.revokeTitle}
        message={revoking ? text.revokeMessage(revoking.email) : ''}
        confirmLabel={text.revoke}
        isPending={revoke.isPending}
        errorMessage={revoke.error instanceof Error ? revoke.error.message : null}
        onConfirm={() =>
          revoking && revoke.mutate(revoking, { onSuccess: () => setRevoking(null) })
        }
        onClose={() => setRevoking(null)}
      />
    </Box>
  );
}

export function InviteDialog({ onClose }: { onClose: () => void }) {
  const roles = useQuery({ queryKey: rbacKeys.roles, queryFn: () => listRoles() });
  const projects = useQuery({ queryKey: projectsQueryKey, queryFn: listProjects });
  const orgRoles = (roles.data ?? []).filter(
    (role) => role.scope === 'organization' && role.isActive,
  );
  const memberRole = orgRoles.find((role) => role.key === 'org-member') ?? orgRoles[0];
  const [form, setForm] = useState({
    email: '',
    firstName: '',
    lastName: '',
    department: '',
    designation: '',
    orgRoleId: '',
  });
  const [assignments, setAssignments] = useState<ProjectAssignment[]>([]);
  const [touched, setTouched] = useState(false);
  const invite = useAdminAction(createInvitation, reportSend);
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const orgRoleId = form.orgRoleId || memberRole?.id || '';
  const invalid = !form.email.includes('@') || !orgRoleId;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (invalid) return;
    invite.mutate(
      {
        email: form.email.trim(),
        firstName: form.firstName.trim() || undefined,
        lastName: form.lastName.trim() || undefined,
        department: form.department,
        designation: form.designation,
        orgRoleId,
        projects: assignments,
      },
      { onSuccess: onClose },
    );
  };

  const f = text.fields;
  const e = adminMessages.employees.fields;
  return (
    <FormDialog
      open
      maxWidth="md"
      title={text.inviteTitle}
      submitLabel={text.invite}
      isPending={invite.isPending}
      errorMessage={invite.error instanceof Error ? invite.error.message : null}
      onClose={onClose}
      onSubmit={submit}
    >
      <TextField
        label={f.email}
        type="email"
        value={form.email}
        onChange={(event) => set('email')(event.target.value)}
        error={touched && !form.email.includes('@')}
        required
        fullWidth
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        <TextField
          label={f.firstName}
          value={form.firstName}
          onChange={(event) => set('firstName')(event.target.value)}
        />
        <TextField
          label={f.lastName}
          value={form.lastName}
          onChange={(event) => set('lastName')(event.target.value)}
        />
        <TextField
          label={e.department}
          value={form.department}
          onChange={(event) => set('department')(event.target.value)}
        />
        <TextField
          label={e.designation}
          value={form.designation}
          onChange={(event) => set('designation')(event.target.value)}
        />
      </Box>
      <TextField
        select
        label={f.orgRole}
        value={orgRoleId}
        onChange={(event) => set('orgRoleId')(event.target.value)}
        fullWidth
      >
        {orgRoles.map((role) => (
          <MenuItem key={role.id} value={role.id}>
            {role.name}
          </MenuItem>
        ))}
      </TextField>
      <ProjectAssignmentsField
        projects={projects.data ?? []}
        roles={roles.data ?? []}
        value={assignments}
        onChange={setAssignments}
        helperText={text.projectsHelper}
      />
    </FormDialog>
  );
}
