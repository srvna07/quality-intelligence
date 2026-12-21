import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import MoreVert from '@mui/icons-material/MoreVert';
import PersonAddOutlined from '@mui/icons-material/PersonAddOutlined';
import {
  DIRECTORY_PAGE_SIZE,
  EMPLOYEE_STATUS_LABELS,
  EMPLOYEE_STATUSES,
  PASSWORD_MIN_LENGTH,
  type EmployeeStatus,
} from '@quality-intelligence/shared/tokens';
import type {
  Employee,
  Project,
  ProjectAssignment,
  Role,
} from '@quality-intelligence/shared/types';
import { ConfirmDialog } from '../confirm-dialog';
import { FormDialog } from '../form-dialog';
import { LoadErrorAlert } from '../load-error-alert';
import { SearchField } from '../search-field';
import { ToneChip } from '../ui/tone-chip';
import { adminMessages } from '../../config/admin-messages';
import { messages } from '../../config/messages';
import { formatDateTime } from '../../lib/format-date';
import { listProjects, projectsQueryKey } from '../../lib/projects-api';
import {
  assignEmployeeProjects,
  createEmployee,
  getEffectiveAccess,
  listEmployees,
  listPermissions,
  listRoles,
  rbacKeys,
  removeEmployee,
  removeEmployeeProject,
  resetEmployeePassword,
  setEmployeeStatus,
  updateEmployee,
  type EmployeeStatusAction,
} from '../../lib/rbac-api';
import { useDebouncedValue } from '../../lib/use-debounced-value';
import { useAuthUser } from '../../store';
import { tableContainerSx } from '../../pages/list-page-styles';
import { PermissionSummary } from './permission-picker';
import { ProjectAssignmentsField } from './project-assignments-field';
import { personName, useAdminAction } from './use-admin-action';

const text = adminMessages.employees;

const STATUS_ACCENTS = {
  active: 'mint',
  suspended: 'peach',
  deactivated: 'rose',
  invited: 'sky',
} as const;

type Dialogs =
  | { kind: 'edit' | 'projects' | 'access' | 'reset' | 'remove'; employee: Employee }
  | { kind: 'status'; employee: Employee; action: EmployeeStatusAction }
  | { kind: 'add' }
  | null;

export function EmployeesSection({ onInvite }: { onInvite?: () => void }) {
  const { can, user } = useAuthUser();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<EmployeeStatus | ''>('');
  const [roleId, setRoleId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState<Dialogs>(null);
  const [menu, setMenu] = useState<{ anchor: HTMLElement; employee: Employee } | null>(null);
  const debounced = useDebouncedValue(search, 300);
  const query = {
    search: debounced || undefined,
    status: status || undefined,
    roleId: roleId || undefined,
    projectId: projectId || undefined,
    page: page + 1,
    pageSize: DIRECTORY_PAGE_SIZE,
  };
  const employees = useQuery({
    queryKey: rbacKeys.employees(query),
    queryFn: () => listEmployees(query),
  });
  const roles = useQuery({
    queryKey: rbacKeys.roles,
    queryFn: () => listRoles(),
    enabled: can('roles:view'),
  });
  const projects = useQuery({ queryKey: projectsQueryKey, queryFn: listProjects });
  const orgRoles = (roles.data ?? []).filter((role) => role.scope === 'organization');

  const openMenu = (anchor: HTMLElement, employee: Employee) => setMenu({ anchor, employee });
  const choose = (next: Dialogs) => {
    setMenu(null);
    setDialog(next);
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <SearchField
          value={search}
          onChange={(value) => {
            setSearch(value);
            setPage(0);
          }}
          placeholder={text.search}
        />
        <TextField
          select
          size="small"
          label={text.columns.status}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as EmployeeStatus | '');
            setPage(0);
          }}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="">{text.allStatuses}</MenuItem>
          {EMPLOYEE_STATUSES.filter((value) => value !== 'invited').map((value) => (
            <MenuItem key={value} value={value}>
              {EMPLOYEE_STATUS_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
        {orgRoles.length > 0 && (
          <TextField
            select
            size="small"
            label={text.columns.role}
            value={roleId}
            onChange={(event) => {
              setRoleId(event.target.value);
              setPage(0);
            }}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">{text.allRoles}</MenuItem>
            {orgRoles.map((role) => (
              <MenuItem key={role.id} value={role.id}>
                {role.name}
              </MenuItem>
            ))}
          </TextField>
        )}
        <TextField
          select
          size="small"
          label={text.project}
          value={projectId}
          onChange={(event) => {
            setProjectId(event.target.value);
            setPage(0);
          }}
          sx={{ minWidth: 180 }}
        >
          <MenuItem value="">{text.allProjects}</MenuItem>
          {(projects.data ?? []).map((project) => (
            <MenuItem key={project.id} value={project.id}>
              {project.name}
            </MenuItem>
          ))}
        </TextField>
        <Box sx={{ flex: 1 }} />
        {can('employees:invite') && onInvite && (
          <Button variant="outlined" onClick={onInvite}>
            {text.invite}
          </Button>
        )}
        {can('employees:invite') && (
          <Button
            variant="contained"
            startIcon={<PersonAddOutlined />}
            onClick={() => setDialog({ kind: 'add' })}
          >
            {text.add}
          </Button>
        )}
      </Box>
      {employees.isPending && <Skeleton variant="rounded" height={280} />}
      {employees.isError && (
        <LoadErrorAlert
          message={adminMessages.loadError}
          onRetry={employees.refetch}
          isRetrying={employees.isFetching}
        />
      )}
      {employees.data && (
        <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
          <Table size="small" aria-label={text.tableLabel}>
            <TableHead>
              <TableRow>
                <TableCell>{text.columns.name}</TableCell>
                <TableCell>{text.columns.details}</TableCell>
                <TableCell>{text.columns.role}</TableCell>
                <TableCell>{text.columns.projects}</TableCell>
                <TableCell>{text.columns.status}</TableCell>
                <TableCell>{text.columns.lastLogin}</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {employees.data.items.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7}>
                    <Typography color="text.secondary">{text.empty}</Typography>
                  </TableCell>
                </TableRow>
              )}
              {employees.data.items.map((employee) => (
                <TableRow key={employee.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>
                      {personName(employee)}
                      {employee.id === user?.id ? ` (${text.you})` : ''}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {employee.email}
                      {employee.employeeId ? ` · ${employee.employeeId}` : ''}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {[employee.department, employee.designation].filter(Boolean).join(' · ')}
                    </Typography>
                  </TableCell>
                  <TableCell>{employee.orgRole.name}</TableCell>
                  <TableCell>
                    <Typography
                      variant="body2"
                      color={employee.projects.length ? undefined : 'text.secondary'}
                    >
                      {employee.projects.length
                        ? employee.projects
                            .map((item) => `${item.projectName} (${item.role.name})`)
                            .join(', ')
                        : text.noProjects}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <ToneChip
                        label={EMPLOYEE_STATUS_LABELS[employee.status]}
                        accent={STATUS_ACCENTS[employee.status]}
                      />
                      {employee.locked && <ToneChip label={text.locked} accent="rose" />}
                    </Box>
                  </TableCell>
                  <TableCell>
                    {employee.lastLoginAt
                      ? formatDateTime(employee.lastLoginAt)
                      : adminMessages.never}
                  </TableCell>
                  <TableCell align="right">
                    <IconButton
                      aria-label={`${text.actions.edit} ${personName(employee)}`}
                      onClick={(event) => openMenu(event.currentTarget, employee)}
                    >
                      <MoreVert />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div"
            count={employees.data.total}
            page={page}
            rowsPerPage={DIRECTORY_PAGE_SIZE}
            rowsPerPageOptions={[DIRECTORY_PAGE_SIZE]}
            onPageChange={(_event, next) => setPage(next)}
          />
        </TableContainer>
      )}
      <Menu open={Boolean(menu)} anchorEl={menu?.anchor} onClose={() => setMenu(null)}>
        {menu && (
          <EmployeeMenuItems
            employee={menu.employee}
            isSelf={menu.employee.id === user?.id}
            choose={choose}
          />
        )}
      </Menu>
      {dialog?.kind === 'add' && (
        <AddEmployeeDialog
          orgRoles={orgRoles}
          roles={roles.data ?? []}
          projects={projects.data ?? []}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'edit' && (
        <EditEmployeeDialog
          employee={dialog.employee}
          orgRoles={orgRoles}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'projects' && (
        <EmployeeProjectsDialog
          employee={dialog.employee}
          roles={roles.data ?? []}
          projects={projects.data ?? []}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'access' && (
        <AccessDialog employee={dialog.employee} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'reset' && (
        <ResetPasswordDialog employee={dialog.employee} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'status' && (
        <StatusDialog
          employee={dialog.employee}
          action={dialog.action}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'remove' && (
        <RemoveDialog employee={dialog.employee} onClose={() => setDialog(null)} />
      )}
    </Box>
  );
}

function EmployeeMenuItems({
  employee,
  isSelf,
  choose,
}: {
  employee: Employee;
  isSelf: boolean;
  choose: (next: Dialogs) => void;
}) {
  const { can } = useAuthUser();
  const items: { label: string; next: Dialogs; show: boolean; danger?: boolean }[] = [
    { label: text.actions.edit, next: { kind: 'edit', employee }, show: can('employees:edit') },
    {
      label: text.actions.projects,
      next: { kind: 'projects', employee },
      show: can('employees:edit') && !isSelf && employee.status === 'active',
    },
    { label: text.actions.access, next: { kind: 'access', employee }, show: true },
    {
      label: text.actions.resetPassword,
      next: { kind: 'reset', employee },
      show: can('employees:edit'),
    },
    {
      label: text.actions.suspend,
      next: { kind: 'status', employee, action: 'suspend' },
      show: can('employees:deactivate') && !isSelf && employee.status === 'active',
    },
    {
      label: text.actions.activate,
      next: { kind: 'status', employee, action: 'activate' },
      show: can('employees:deactivate') && !isSelf && employee.status !== 'active',
    },
    {
      label: text.actions.deactivate,
      next: { kind: 'status', employee, action: 'deactivate' },
      show: can('employees:deactivate') && !isSelf && employee.status !== 'deactivated',
      danger: true,
    },
    {
      label: text.actions.remove,
      next: { kind: 'remove', employee },
      show: can('employees:remove') && !isSelf,
      danger: true,
    },
  ];
  return (
    <>
      {items
        .filter((item) => item.show)
        .map((item) => (
          <MenuItem
            key={item.label}
            onClick={() => choose(item.next)}
            sx={item.danger ? { color: 'error.main' } : undefined}
          >
            {item.label}
          </MenuItem>
        ))}
    </>
  );
}

function AddEmployeeDialog({
  orgRoles,
  roles,
  projects,
  onClose,
}: {
  orgRoles: Role[];
  roles: Role[];
  projects: Project[];
  onClose: () => void;
}) {
  const memberRole = orgRoles.find((role) => role.key === 'org-member') ?? orgRoles[0];
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    employeeId: '',
    department: '',
    designation: '',
    password: '',
    orgRoleId: memberRole?.id ?? '',
  });
  const [assignments, setAssignments] = useState<ProjectAssignment[]>([]);
  const [touched, setTouched] = useState(false);
  const create = useAdminAction(createEmployee);
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const invalid =
    !form.firstName.trim() ||
    !form.lastName.trim() ||
    !form.email.includes('@') ||
    form.password.length < PASSWORD_MIN_LENGTH ||
    !form.orgRoleId;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setTouched(true);
    if (invalid) return;
    create.mutate({ ...form, projects: assignments }, { onSuccess: onClose });
  };

  return (
    <FormDialog
      open
      maxWidth="md"
      title={text.addTitle}
      isPending={create.isPending}
      errorMessage={create.error instanceof Error ? create.error.message : null}
      onClose={onClose}
      onSubmit={submit}
    >
      <EmployeeFields form={form} set={set} touched={touched} orgRoles={orgRoles} />
      <TextField
        label={text.fields.email}
        type="email"
        value={form.email}
        onChange={(event) => set('email')(event.target.value)}
        error={touched && !form.email.includes('@')}
        required
        fullWidth
      />
      <TextField
        label={text.fields.password}
        type="password"
        autoComplete="new-password"
        value={form.password}
        onChange={(event) => set('password')(event.target.value)}
        error={touched && form.password.length < PASSWORD_MIN_LENGTH}
        helperText={text.passwordHelper}
        required
        fullWidth
      />
      <ProjectAssignmentsField
        projects={projects}
        roles={roles}
        value={assignments}
        onChange={setAssignments}
      />
    </FormDialog>
  );
}

type EmployeeForm = {
  firstName: string;
  lastName: string;
  employeeId: string;
  department: string;
  designation: string;
  orgRoleId: string;
};

function EmployeeFields({
  form,
  set,
  touched,
  orgRoles,
  roleLocked = false,
}: {
  form: EmployeeForm;
  set: (key: keyof EmployeeForm) => (value: string) => void;
  touched: boolean;
  orgRoles: Role[];
  roleLocked?: boolean;
}) {
  return (
    <>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
        <TextField
          label={text.fields.firstName}
          value={form.firstName}
          onChange={(e) => set('firstName')(e.target.value)}
          error={touched && !form.firstName.trim()}
          required
        />
        <TextField
          label={text.fields.lastName}
          value={form.lastName}
          onChange={(e) => set('lastName')(e.target.value)}
          error={touched && !form.lastName.trim()}
          required
        />
        <TextField
          label={text.fields.employeeId}
          value={form.employeeId}
          onChange={(e) => set('employeeId')(e.target.value)}
        />
        <TextField
          select
          label={text.fields.orgRole}
          value={form.orgRoleId}
          onChange={(e) => set('orgRoleId')(e.target.value)}
          disabled={roleLocked || orgRoles.length === 0}
        >
          {orgRoles
            .filter((role) => role.isActive || role.id === form.orgRoleId)
            .map((role) => (
              <MenuItem key={role.id} value={role.id}>
                {role.name}
              </MenuItem>
            ))}
        </TextField>
        <TextField
          label={text.fields.department}
          value={form.department}
          onChange={(e) => set('department')(e.target.value)}
        />
        <TextField
          label={text.fields.designation}
          value={form.designation}
          onChange={(e) => set('designation')(e.target.value)}
        />
      </Box>
    </>
  );
}

function EditEmployeeDialog({
  employee,
  orgRoles,
  onClose,
}: {
  employee: Employee;
  orgRoles: Role[];
  onClose: () => void;
}) {
  const { user } = useAuthUser();
  const [form, setForm] = useState<EmployeeForm>({
    firstName: employee.firstName,
    lastName: employee.lastName,
    employeeId: employee.employeeId ?? '',
    department: employee.department ?? '',
    designation: employee.designation ?? '',
    orgRoleId: employee.orgRole.id,
  });
  const save = useAdminAction((input: EmployeeForm) =>
    updateEmployee(employee.id, {
      ...input,
      orgRoleId: input.orgRoleId === employee.orgRole.id ? undefined : input.orgRoleId,
    }),
  );
  const set = (key: keyof EmployeeForm) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const roles = orgRoles.length ? orgRoles : [{ ...employee.orgRole, isActive: true } as Role];

  return (
    <FormDialog
      open
      maxWidth="md"
      title={text.editTitle(personName(employee))}
      isPending={save.isPending}
      errorMessage={save.error instanceof Error ? save.error.message : null}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(form, { onSuccess: onClose });
      }}
      submitDisabled={!form.firstName.trim() || !form.lastName.trim()}
    >
      <EmployeeFields
        form={form}
        set={set}
        touched
        orgRoles={roles}
        roleLocked={employee.id === user?.id}
      />
    </FormDialog>
  );
}

function EmployeeProjectsDialog({
  employee,
  roles,
  projects,
  onClose,
}: {
  employee: Employee;
  roles: Role[];
  projects: Project[];
  onClose: () => void;
}) {
  const current = employee.projects.map((item) => ({
    projectId: item.projectId,
    roleId: item.role.id,
  }));
  const [assignments, setAssignments] = useState<ProjectAssignment[]>(current);
  const save = useAdminAction(async (next: ProjectAssignment[]) => {
    const removed = current.filter((item) => !next.some((row) => row.projectId === item.projectId));
    for (const item of removed) await removeEmployeeProject(employee.id, item.projectId);
    const changed = next.filter(
      (row) =>
        !current.some((item) => item.projectId === row.projectId && item.roleId === row.roleId),
    );
    if (changed.length) await assignEmployeeProjects(employee.id, { assignments: changed });
  });

  return (
    <FormDialog
      open
      maxWidth="md"
      title={text.projectsTitle(personName(employee))}
      isPending={save.isPending}
      errorMessage={save.error instanceof Error ? save.error.message : null}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(assignments, { onSuccess: onClose });
      }}
    >
      <ProjectAssignmentsField
        projects={projects}
        roles={roles}
        value={assignments}
        onChange={setAssignments}
      />
    </FormDialog>
  );
}

function AccessDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const access = useQuery({
    queryKey: rbacKeys.access(employee.id),
    queryFn: () => getEffectiveAccess(employee.id),
  });
  const catalogue = useQuery({ queryKey: rbacKeys.permissions, queryFn: listPermissions });
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{text.accessTitle(personName(employee))}</DialogTitle>
      <DialogContent>
        {(access.isPending || catalogue.isPending) && <Skeleton variant="rounded" height={160} />}
        {access.isError && (
          <LoadErrorAlert
            message={adminMessages.loadError}
            onRetry={access.refetch}
            isRetrying={access.isFetching}
          />
        )}
        {access.data && catalogue.data && (
          <EffectiveAccessView access={access.data} catalogue={catalogue.data} />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{messages.common.close}</Button>
      </DialogActions>
    </Dialog>
  );
}

export function EffectiveAccessView({
  access,
  catalogue,
}: {
  access: Awaited<ReturnType<typeof getEffectiveAccess>>;
  catalogue: Awaited<ReturnType<typeof listPermissions>>;
}) {
  const a = adminMessages.access;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box>
        <Typography variant="subtitle1">
          {a.organization} · {access.orgRole.name} · {EMPLOYEE_STATUS_LABELS[access.status]}
        </Typography>
        <PermissionSummary catalogue={catalogue} permissions={access.organization} />
      </Box>
      {access.projects.map((project) => (
        <Box key={project.projectId}>
          <Divider sx={{ mb: 1 }} />
          <Typography variant="subtitle1">{project.projectName}</Typography>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            {project.viaOrganization
              ? a.viaOrganization
              : project.role
                ? a.projectRole(project.role.name)
                : a.noProjectAccess}
          </Typography>
          <PermissionSummary catalogue={catalogue} permissions={project.permissions} />
        </Box>
      ))}
    </Box>
  );
}

function ResetPasswordDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const [password, setPassword] = useState('');
  const reset = useAdminAction((next: string) => resetEmployeePassword(employee.id, next));
  return (
    <FormDialog
      open
      title={text.resetTitle(personName(employee))}
      isPending={reset.isPending}
      errorMessage={reset.error instanceof Error ? reset.error.message : null}
      submitDisabled={password.length < PASSWORD_MIN_LENGTH}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        reset.mutate(password, { onSuccess: onClose });
      }}
    >
      <TextField
        label={text.fields.password}
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        helperText={text.passwordHelper}
        fullWidth
      />
    </FormDialog>
  );
}

function StatusDialog({
  employee,
  action,
  onClose,
}: {
  employee: Employee;
  action: EmployeeStatusAction;
  onClose: () => void;
}) {
  const change = useAdminAction(() => setEmployeeStatus(employee.id, action));
  const name = personName(employee);
  if (action === 'activate') {
    return (
      <ConfirmDialog
        open
        title={text.actions.activate}
        message={`${text.actions.activate}: ${name}`}
        confirmLabel={text.actions.activate}
        isPending={change.isPending}
        errorMessage={change.error instanceof Error ? change.error.message : null}
        onConfirm={() => change.mutate(undefined, { onSuccess: onClose })}
        onClose={onClose}
      />
    );
  }
  const suspend = action === 'suspend';
  return (
    <ConfirmDialog
      open
      title={suspend ? text.confirm.suspendTitle : text.confirm.deactivateTitle}
      message={suspend ? text.confirm.suspend(name) : text.confirm.deactivate(name)}
      confirmLabel={suspend ? text.actions.suspend : text.actions.deactivate}
      isPending={change.isPending}
      errorMessage={change.error instanceof Error ? change.error.message : null}
      onConfirm={() => change.mutate(undefined, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}

function RemoveDialog({ employee, onClose }: { employee: Employee; onClose: () => void }) {
  const remove = useAdminAction(() => removeEmployee(employee.id), messages.toasts.deleted);
  return (
    <ConfirmDialog
      open
      title={text.confirm.removeTitle}
      message={text.confirm.remove(personName(employee))}
      confirmLabel={text.actions.remove}
      confirmText={employee.email}
      isPending={remove.isPending}
      errorMessage={remove.error instanceof Error ? remove.error.message : null}
      onConfirm={() => remove.mutate(undefined, { onSuccess: onClose })}
      onClose={onClose}
    />
  );
}
