import { useState } from 'react';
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
import Typography from '@mui/material/Typography';
import {
  PROJECT_STATUS_LABELS,
  PROJECT_STATUSES,
  type ProjectStatus,
} from '@quality-intelligence/shared/tokens';
import type { Project } from '@quality-intelligence/shared/types';
import { FormDialog } from '../form-dialog';
import { LoadErrorAlert } from '../load-error-alert';
import { ToneChip } from '../ui/tone-chip';
import { MembersDialog } from '../projects/members-dialog';
import { adminMessages } from '../../config/admin-messages';
import { listProjects, projectsQueryKey, updateProject } from '../../lib/projects-api';
import { listEmployees, rbacKeys } from '../../lib/rbac-api';
import { tableContainerSx } from '../../pages/list-page-styles';
import { useAdminAction } from './use-admin-action';

const text = adminMessages.projects;
const STATUS_ACCENTS = { active: 'mint', on_hold: 'peach', archived: 'sky' } as const;

/** Projects of the organisation with their owner and members, and member management. */
export function ProjectsSection() {
  const projects = useQuery({ queryKey: projectsQueryKey, queryFn: listProjects });
  const [members, setMembers] = useState<Project | null>(null);
  const [editing, setEditing] = useState<Project | null>(null);

  if (projects.isPending) return <Skeleton variant="rounded" height={240} />;
  if (projects.isError) {
    return (
      <LoadErrorAlert
        message={adminMessages.loadError}
        onRetry={projects.refetch}
        isRetrying={projects.isFetching}
      />
    );
  }
  return (
    <>
      {projects.data.length === 0 && <Typography color="text.secondary">{text.empty}</Typography>}
      {projects.data.length > 0 && (
        <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
          <Table size="small" aria-label={text.tableLabel}>
            <TableHead>
              <TableRow>
                <TableCell>{text.columns.name}</TableCell>
                <TableCell>{text.columns.key}</TableCell>
                <TableCell>{text.columns.owner}</TableCell>
                <TableCell>{text.columns.status}</TableCell>
                <TableCell>{text.columns.members}</TableCell>
                <TableCell />
              </TableRow>
            </TableHead>
            <TableBody>
              {projects.data.map((project) => (
                <TableRow key={project.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600}>
                      {project.name}
                    </Typography>
                    {project.description && (
                      <Typography variant="caption" color="text.secondary">
                        {project.description}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell>{project.key ?? '—'}</TableCell>
                  <TableCell>
                    {project.owner
                      ? `${project.owner.name} · ${project.owner.email}`
                      : text.noOwner}
                  </TableCell>
                  <TableCell>
                    <ToneChip
                      label={PROJECT_STATUS_LABELS[project.status]}
                      accent={STATUS_ACCENTS[project.status]}
                    />
                  </TableCell>
                  <TableCell>{project.memberCount}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Button size="small" onClick={() => setEditing(project)}>
                      {text.edit}
                    </Button>
                    <Button size="small" onClick={() => setMembers(project)}>
                      {text.manage}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      <MembersDialog project={members} onClose={() => setMembers(null)} />
      {editing && <ProjectDialog project={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function ProjectDialog({ project, onClose }: { project: Project; onClose: () => void }) {
  const [form, setForm] = useState({
    name: project.name,
    description: project.description ?? '',
    key: project.key ?? '',
    status: project.status as ProjectStatus,
    ownerId: project.owner?.id ?? '',
  });
  const people = useQuery({
    queryKey: rbacKeys.employees({ status: 'active', pageSize: 100 }),
    queryFn: () => listEmployees({ status: 'active', page: 1, pageSize: 100 }),
  });
  const save = useAdminAction(() =>
    updateProject(project.id, {
      name: form.name,
      description: form.description,
      key: form.key,
      status: form.status,
      ownerId: form.ownerId || null,
    }),
  );
  const set = (key: keyof typeof form) => (value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  return (
    <FormDialog
      open
      title={text.editTitle(project.name)}
      isPending={save.isPending}
      errorMessage={save.error instanceof Error ? save.error.message : null}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        save.mutate(undefined, { onSuccess: onClose });
      }}
      submitDisabled={!form.name.trim()}
    >
      <TextField
        label={adminMessages.roles.name}
        value={form.name}
        onChange={(e) => set('name')(e.target.value)}
        required
        fullWidth
      />
      <TextField
        label={adminMessages.roles.description}
        value={form.description}
        onChange={(e) => set('description')(e.target.value)}
        multiline
        fullWidth
      />
      <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
        <TextField
          label={text.key}
          helperText={text.keyHelper}
          value={form.key}
          onChange={(e) => set('key')(e.target.value.toUpperCase())}
        />
        <TextField
          select
          label={text.status}
          value={form.status}
          onChange={(e) => set('status')(e.target.value)}
        >
          {PROJECT_STATUSES.map((status) => (
            <MenuItem key={status} value={status}>
              {PROJECT_STATUS_LABELS[status]}
            </MenuItem>
          ))}
        </TextField>
      </Box>
      <TextField
        select
        label={text.owner}
        value={form.ownerId}
        onChange={(e) => set('ownerId')(e.target.value)}
        fullWidth
      >
        <MenuItem value="">{text.noOwner}</MenuItem>
        {(people.data?.items ?? []).map((person) => (
          <MenuItem key={person.id} value={person.id}>
            {person.firstName} {person.lastName} · {person.email}
          </MenuItem>
        ))}
        {project.owner &&
          !(people.data?.items ?? []).some((person) => person.id === project.owner?.id) && (
            <MenuItem value={project.owner.id}>{project.owner.name}</MenuItem>
          )}
      </TextField>
    </FormDialog>
  );
}
