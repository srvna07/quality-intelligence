import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
import PersonAddOutlined from '@mui/icons-material/PersonAddOutlined';
import {
  NAV_LABELS,
  PASSWORD_MIN_LENGTH,
  PERMISSIONS,
  USER_ROLES,
  USER_ROLE_LABELS,
  type UserRole,
} from '@quality-intelligence/shared/tokens';
import type { ManagedUser } from '@quality-intelligence/shared/types';
import { FormDialog } from '../components/form-dialog';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { ToneChip } from '../components/ui/tone-chip';
import { messages } from '../config/messages';
import { qualityMessages } from '../config/quality-messages';
import { formatDateTime } from '../lib/format-date';
import {
  createUser,
  listUsers,
  qualityKeys,
  resetUserPassword,
  setUserActive,
  updateUser,
} from '../lib/quality-api';
import { useAiAction } from '../lib/use-ai-action';
import { useAuthUser } from '../store';
import { tableContainerSx } from './list-page-styles';

const text = qualityMessages.users;

export default function UsersPage() {
  const { can, user } = useAuthUser();
  const canManage = can(PERMISSIONS.usersManage);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [resetting, setResetting] = useState<ManagedUser | null>(null);

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: qualityKeys.users,
    queryFn: listUsers,
    enabled: canManage,
  });
  const toggle = useAiAction(
    ({ id, active }: { id: string; active: boolean }) => setUserActive(id, active),
    { invalidate: [qualityKeys.users], success: text.saved },
  );

  if (!canManage) {
    return (
      <>
        <PageHeader title={NAV_LABELS.users} subtitle={text.subtitle} />
        <Alert severity="info">{messages.audit.noAccess}</Alert>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={NAV_LABELS.users}
        subtitle={text.subtitle}
        actions={
          <Button
            variant="contained"
            startIcon={<PersonAddOutlined />}
            onClick={() => setCreating(true)}
          >
            {text.add}
          </Button>
        }
      />
      {isPending && <Skeleton variant="rounded" height={240} />}
      {isError && (
        <LoadErrorAlert message={text.loadError} onRetry={refetch} isRetrying={isFetching} />
      )}
      {data && (
        <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
          <Table size="small" aria-label={text.tableLabel}>
            <TableHead>
              <TableRow>
                <TableCell>{text.columns.name}</TableCell>
                <TableCell>{text.columns.email}</TableCell>
                <TableCell>{text.columns.role}</TableCell>
                <TableCell>{text.columns.status}</TableCell>
                <TableCell>{text.columns.lastLogin}</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {data.map((member) => {
                const isSelf = member.id === user?.id;
                return (
                  <TableRow key={member.id}>
                    <TableCell>
                      {member.firstName} {member.lastName}
                    </TableCell>
                    <TableCell>{member.email}</TableCell>
                    <TableCell>{USER_ROLE_LABELS[member.role]}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.5 }}>
                        <ToneChip
                          label={member.active ? text.active : text.inactive}
                          accent={member.active ? 'mint' : 'sky'}
                        />
                        {member.locked && <ToneChip label={text.locked} accent="rose" />}
                      </Box>
                    </TableCell>
                    <TableCell>
                      {member.lastLoginAt ? formatDateTime(member.lastLoginAt) : text.never}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Button size="small" disabled={isSelf} onClick={() => setEditing(member)}>
                        {text.editTitle}
                      </Button>
                      <Button size="small" onClick={() => setResetting(member)}>
                        {text.resetPassword}
                      </Button>
                      <Button
                        size="small"
                        color={member.active ? 'error' : 'primary'}
                        disabled={isSelf || toggle.isPending}
                        onClick={() => toggle.mutate({ id: member.id, active: !member.active })}
                      >
                        {member.active ? text.deactivate : text.reactivate}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <CreateUserDialog open={creating} onClose={() => setCreating(false)} />
      <RoleDialog member={editing} onClose={() => setEditing(null)} />
      <ResetPasswordDialog member={resetting} onClose={() => setResetting(null)} />
    </>
  );
}

function CreateUserDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('tester');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);

  const create = useMutation({
    mutationFn: createUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: qualityKeys.users });
      setFirstName('');
      setLastName('');
      setEmail('');
      setPassword('');
      setTouched(false);
      onClose();
    },
  });
  const passwordShort = password.length < PASSWORD_MIN_LENGTH;
  const invalid = !firstName.trim() || !lastName.trim() || !email.includes('@') || passwordShort;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (invalid) return;
    create.mutate({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim(),
      role,
      password,
    });
  };

  return (
    <FormDialog
      open={open}
      title={text.addTitle}
      isPending={create.isPending}
      errorMessage={create.error instanceof Error ? create.error.message : null}
      onClose={onClose}
      onSubmit={submit}
    >
      <Box sx={{ display: 'flex', gap: 2 }}>
        <TextField
          label="First name"
          value={firstName}
          onChange={(event) => setFirstName(event.target.value)}
          error={touched && !firstName.trim()}
          required
          fullWidth
        />
        <TextField
          label="Last name"
          value={lastName}
          onChange={(event) => setLastName(event.target.value)}
          error={touched && !lastName.trim()}
          required
          fullWidth
        />
      </Box>
      <TextField
        label={text.fields.email}
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={touched && !email.includes('@')}
        required
        fullWidth
      />
      <TextField
        select
        label={text.fields.role}
        value={role}
        onChange={(event) => setRole(event.target.value as UserRole)}
        fullWidth
      >
        {USER_ROLES.map((value) => (
          <MenuItem key={value} value={value}>
            {USER_ROLE_LABELS[value]}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label={text.fields.password}
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        error={touched && passwordShort}
        helperText={text.passwordHelper}
        required
        fullWidth
      />
    </FormDialog>
  );
}

function RoleDialog({ member, onClose }: { member: ManagedUser | null; onClose: () => void }) {
  const [role, setRole] = useState<UserRole | ''>('');
  const update = useAiAction(
    ({ id, next }: { id: string; next: UserRole }) => updateUser(id, { role: next }),
    { invalidate: [qualityKeys.users], success: text.saved },
  );
  const value = role || member?.role || 'tester';

  return (
    <FormDialog
      open={Boolean(member)}
      title={text.editTitle}
      isPending={update.isPending}
      errorMessage={null}
      onClose={() => {
        setRole('');
        onClose();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!member) return;
        update.mutate(
          { id: member.id, next: value },
          {
            onSuccess: () => {
              setRole('');
              onClose();
            },
          },
        );
      }}
    >
      <TextField
        select
        label={text.fields.role}
        value={value}
        onChange={(event) => setRole(event.target.value as UserRole)}
        fullWidth
      >
        {USER_ROLES.map((item) => (
          <MenuItem key={item} value={item}>
            {USER_ROLE_LABELS[item]}
          </MenuItem>
        ))}
      </TextField>
    </FormDialog>
  );
}

function ResetPasswordDialog({
  member,
  onClose,
}: {
  member: ManagedUser | null;
  onClose: () => void;
}) {
  const [password, setPassword] = useState('');
  const reset = useAiAction(
    ({ id, next }: { id: string; next: string }) => resetUserPassword(id, next),
    { invalidate: [qualityKeys.users], success: text.saved },
  );
  const short = password.length < PASSWORD_MIN_LENGTH;

  return (
    <FormDialog
      open={Boolean(member)}
      title={text.resetTitle(member ? `${member.firstName} ${member.lastName}` : '')}
      isPending={reset.isPending}
      errorMessage={null}
      submitDisabled={short}
      onClose={() => {
        setPassword('');
        onClose();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!member || short) return;
        reset.mutate(
          { id: member.id, next: password },
          {
            onSuccess: () => {
              setPassword('');
              onClose();
            },
          },
        );
      }}
    >
      <TextField
        label={text.fields.password}
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        helperText={text.passwordHelper}
        required
        fullWidth
      />
    </FormDialog>
  );
}
