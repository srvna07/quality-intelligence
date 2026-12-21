import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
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
import AddOutlined from '@mui/icons-material/AddOutlined';
import {
  ACCESS_ALL_PROJECTS,
  PERMISSION_CATALOG,
  PERMISSION_SCOPE_LABELS,
  PERMISSION_SCOPES,
  isPermissionKey,
  type PermissionScope,
} from '@quality-intelligence/shared/tokens';
import type { PermissionEntry, Role } from '@quality-intelligence/shared/types';
import { ConfirmDialog } from '../confirm-dialog';
import { FormDialog } from '../form-dialog';
import { LoadErrorAlert } from '../load-error-alert';
import { ToneChip } from '../ui/tone-chip';
import { adminMessages } from '../../config/admin-messages';
import { messages } from '../../config/messages';
import { formatDateTime } from '../../lib/format-date';
import {
  createRole,
  deleteRole,
  duplicateRole,
  listPermissions,
  listRoleHistory,
  listRoleMembers,
  listRoles,
  rbacKeys,
  updateRole,
} from '../../lib/rbac-api';
import { useAuthUser } from '../../store';
import { tableContainerSx } from '../../pages/list-page-styles';
import { PermissionPicker } from './permission-picker';
import { useAdminAction } from './use-admin-action';

const text = adminMessages.roles;

type Editing = { mode: 'create' } | { mode: 'edit'; role: Role };

/** Who may grant what in the role editor: only permissions the signed-in user holds. */
export function useGrantable() {
  const { user } = useAuthUser();
  return (key: string) => {
    if (!user || !isPermissionKey(key)) return false;
    return PERMISSION_CATALOG[key].scope === 'organization'
      ? user.permissions.includes(key)
      : user.permissions.includes(ACCESS_ALL_PROJECTS);
  };
}

export function RolesSection() {
  const { can } = useAuthUser();
  const roles = useQuery({ queryKey: rbacKeys.roles, queryFn: () => listRoles() });
  const catalogue = useQuery({ queryKey: rbacKeys.permissions, queryFn: listPermissions });
  const [editing, setEditing] = useState<Editing | null>(null);
  const [duplicating, setDuplicating] = useState<Role | null>(null);
  const [members, setMembers] = useState<Role | null>(null);
  const [history, setHistory] = useState<Role | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);
  const toggle = useAdminAction((role: Role) => updateRole(role.id, { isActive: !role.isActive }));
  const remove = useAdminAction((role: Role) => deleteRole(role.id), messages.toasts.deleted);

  if (roles.isPending || catalogue.isPending) return <Skeleton variant="rounded" height={320} />;
  if (roles.isError || catalogue.isError) {
    return (
      <LoadErrorAlert
        message={adminMessages.loadError}
        onRetry={roles.refetch}
        isRetrying={roles.isFetching}
      />
    );
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {can('roles:create') && can('permissions:assign') && (
        <Box>
          <Button
            variant="contained"
            startIcon={<AddOutlined />}
            onClick={() => setEditing({ mode: 'create' })}
          >
            {text.create}
          </Button>
        </Box>
      )}
      {PERMISSION_SCOPES.map((scope) => (
        <Box key={scope}>
          <Typography variant="h6" gutterBottom>
            {scope === 'organization' ? text.organizationRoles : text.projectRoles}
          </Typography>
          <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
            <Table
              size="small"
              aria-label={scope === 'organization' ? text.organizationRoles : text.projectRoles}
            >
              <TableHead>
                <TableRow>
                  <TableCell>{text.name}</TableCell>
                  <TableCell>{text.description}</TableCell>
                  <TableCell>{adminMessages.matrix.permission}</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {roles.data
                  .filter((role) => role.scope === scope)
                  .map((role) => (
                    <TableRow key={role.id}>
                      <TableCell>
                        <Box
                          sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}
                        >
                          <Typography variant="body2" fontWeight={600}>
                            {role.name}
                          </Typography>
                          <ToneChip
                            label={role.isSystem ? text.system : text.custom}
                            accent={role.isSystem ? 'lavender' : 'mint'}
                          />
                          {!role.isActive && <ToneChip label={text.inactive} accent="rose" />}
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {role.description}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        <Typography variant="body2">
                          {text.permissions(role.permissions.length)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {text.members(role.memberCount)}
                        </Typography>
                      </TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Button size="small" onClick={() => setEditing({ mode: 'edit', role })}>
                          {role.isSystem || !can('roles:edit')
                            ? text.actions.view
                            : text.actions.edit}
                        </Button>
                        {can('roles:create') && can('permissions:assign') && (
                          <Button size="small" onClick={() => setDuplicating(role)}>
                            {text.actions.duplicate}
                          </Button>
                        )}
                        {can('employees:view') && (
                          <Button size="small" onClick={() => setMembers(role)}>
                            {text.actions.members}
                          </Button>
                        )}
                        {can('audit-logs:view') && (
                          <Button size="small" onClick={() => setHistory(role)}>
                            {text.actions.history}
                          </Button>
                        )}
                        {!role.isSystem && can('roles:edit') && can('permissions:assign') && (
                          <Button
                            size="small"
                            disabled={toggle.isPending}
                            onClick={() => toggle.mutate(role)}
                          >
                            {role.isActive ? text.actions.deactivate : text.actions.activate}
                          </Button>
                        )}
                        {!role.isSystem && can('roles:delete') && (
                          <Button
                            size="small"
                            color="error"
                            disabled={role.memberCount + role.invitationCount > 0}
                            onClick={() => setDeleting(role)}
                          >
                            {text.actions.delete}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      ))}
      {editing && (
        <RoleDialog
          editing={editing}
          catalogue={catalogue.data}
          canEdit={can('roles:edit') && can('permissions:assign')}
          onClose={() => setEditing(null)}
        />
      )}
      <DuplicateDialog role={duplicating} onClose={() => setDuplicating(null)} />
      <MembersDialog role={members} onClose={() => setMembers(null)} />
      <HistoryDialog role={history} onClose={() => setHistory(null)} />
      <ConfirmDialog
        open={Boolean(deleting)}
        title={text.deleteTitle}
        message={deleting ? text.deleteMessage(deleting.name) : ''}
        confirmLabel={text.actions.delete}
        isPending={remove.isPending}
        errorMessage={remove.error instanceof Error ? remove.error.message : null}
        onConfirm={() =>
          deleting && remove.mutate(deleting, { onSuccess: () => setDeleting(null) })
        }
        onClose={() => setDeleting(null)}
      />
    </Box>
  );
}

function RoleDialog({
  editing,
  catalogue,
  canEdit,
  onClose,
}: {
  editing: Editing;
  catalogue: PermissionEntry[];
  canEdit: boolean;
  onClose: () => void;
}) {
  const role = editing.mode === 'edit' ? editing.role : null;
  const readOnly = Boolean(role?.isSystem) || (role !== null && !canEdit);
  const grantable = useGrantable();
  const [name, setName] = useState(role?.name ?? '');
  const [description, setDescription] = useState(role?.description ?? '');
  const [scope, setScope] = useState<PermissionScope>(role?.scope ?? 'project');
  const [permissions, setPermissions] = useState<string[]>(role?.permissions ?? []);
  const save = useAdminAction(() =>
    role
      ? updateRole(role.id, { name, description, permissions })
      : createRole({ name, description, scope, permissions }),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (readOnly) return onClose();
    save.mutate(undefined, { onSuccess: onClose });
  };

  return (
    <FormDialog
      open
      maxWidth="md"
      title={role ? text.editTitle(role.name) : text.createTitle}
      isPending={save.isPending}
      errorMessage={save.error instanceof Error ? save.error.message : null}
      onClose={onClose}
      onSubmit={submit}
      submitLabel={readOnly ? messages.common.close : messages.common.save}
      submitDisabled={!readOnly && !name.trim()}
    >
      {role?.isSystem && <Typography color="text.secondary">{text.systemLocked}</Typography>}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        <TextField
          label={text.name}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          disabled={readOnly}
        />
        <TextField
          select
          label={text.scope}
          value={scope}
          helperText={text.scopeHelper}
          onChange={(e) => {
            setScope(e.target.value as PermissionScope);
            setPermissions([]);
          }}
          disabled={Boolean(role)}
        >
          {PERMISSION_SCOPES.map((value) => (
            <MenuItem key={value} value={value}>
              {PERMISSION_SCOPE_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
      </Box>
      <TextField
        label={text.description}
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        disabled={readOnly}
        multiline
      />
      <PermissionPicker
        catalogue={catalogue}
        scope={scope}
        value={permissions}
        onChange={readOnly ? undefined : setPermissions}
        grantable={grantable}
      />
    </FormDialog>
  );
}

function DuplicateDialog({ role, onClose }: { role: Role | null; onClose: () => void }) {
  const [name, setName] = useState('');
  const duplicate = useAdminAction((input: { id: string; name: string }) =>
    duplicateRole(input.id, input.name),
  );
  const value = name || (role ? text.duplicateName(role.name) : '');
  return (
    <FormDialog
      open={Boolean(role)}
      title={role ? text.duplicateTitle(role.name) : ''}
      isPending={duplicate.isPending}
      errorMessage={duplicate.error instanceof Error ? duplicate.error.message : null}
      onClose={() => {
        setName('');
        onClose();
      }}
      onSubmit={(event) => {
        event.preventDefault();
        if (!role) return;
        duplicate.mutate(
          { id: role.id, name: value },
          {
            onSuccess: () => {
              setName('');
              onClose();
            },
          },
        );
      }}
    >
      <TextField
        label={text.name}
        value={value}
        onChange={(e) => setName(e.target.value)}
        required
        fullWidth
      />
    </FormDialog>
  );
}

function MembersDialog({ role, onClose }: { role: Role | null; onClose: () => void }) {
  const { data, isPending } = useQuery({
    queryKey: rbacKeys.roleMembers(role?.id ?? ''),
    queryFn: () => listRoleMembers(role?.id ?? ''),
    enabled: Boolean(role),
  });
  return (
    <Dialog open={Boolean(role)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{role ? text.membersTitle(role.name) : ''}</DialogTitle>
      <DialogContent>
        {isPending && <Skeleton variant="rounded" height={120} />}
        {data?.length === 0 && <Typography color="text.secondary">{text.noMembers}</Typography>}
        {data?.map((member) => (
          <Typography
            key={`${member.userId}-${member.projectId ?? ''}`}
            variant="body2"
            sx={{ py: 0.5 }}
          >
            {member.name} · {member.email}
            {member.projectName ? ` · ${member.projectName}` : ''}
          </Typography>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{messages.common.close}</Button>
      </DialogActions>
    </Dialog>
  );
}

function HistoryDialog({ role, onClose }: { role: Role | null; onClose: () => void }) {
  const { data, isPending } = useQuery({
    queryKey: rbacKeys.roleHistory(role?.id ?? ''),
    queryFn: () => listRoleHistory(role?.id ?? ''),
    enabled: Boolean(role),
  });
  return (
    <Dialog open={Boolean(role)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{role ? text.historyTitle(role.name) : ''}</DialogTitle>
      <DialogContent>
        {isPending && <Skeleton variant="rounded" height={120} />}
        {data?.length === 0 && <Typography color="text.secondary">{text.noHistory}</Typography>}
        {data?.map((entry) => {
          const details = (entry.details ?? {}) as { added?: string[]; removed?: string[] };
          return (
            <Box key={entry.id} sx={{ py: 1, borderBottom: 1, borderColor: 'divider' }}>
              <Typography variant="body2" fontWeight={600}>
                {entry.action.replace('Roles.', '')} · {entry.userEmail ?? ''}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {formatDateTime(entry.createdAt)}
              </Typography>
              {details.added?.length ? (
                <Typography variant="body2">
                  {text.added}: {details.added.join(', ')}
                </Typography>
              ) : null}
              {details.removed?.length ? (
                <Typography variant="body2">
                  {text.removed}: {details.removed.join(', ')}
                </Typography>
              ) : null}
            </Box>
          );
        })}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{messages.common.close}</Button>
      </DialogActions>
    </Dialog>
  );
}
