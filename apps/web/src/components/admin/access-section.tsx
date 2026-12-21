import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { PERMISSION_CATALOG, isPermissionKey } from '@quality-intelligence/shared/tokens';
import type {
  AccessCheckResult,
  Employee,
  PermissionEntry,
} from '@quality-intelligence/shared/types';
import { adminMessages } from '../../config/admin-messages';
import { listProjects, projectsQueryKey } from '../../lib/projects-api';
import {
  checkAccess,
  getEffectiveAccess,
  listEmployees,
  listPermissions,
  rbacKeys,
} from '../../lib/rbac-api';
import { useDebouncedValue } from '../../lib/use-debounced-value';
import { EffectiveAccessView } from './employees-section';
import { personName } from './use-admin-action';

const text = adminMessages.access;
const panelSx = { p: 3, borderRadius: 3, border: 1, borderColor: 'divider' } as const;

/** Answers "can this person do this?" with the reason, and shows everything they can do. */
export function AccessSection() {
  const [search, setSearch] = useState('');
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [permission, setPermission] = useState<PermissionEntry | null>(null);
  const [projectId, setProjectId] = useState('');
  const [result, setResult] = useState<AccessCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const debounced = useDebouncedValue(search, 300);
  const people = useQuery({
    queryKey: rbacKeys.employees({ search: debounced, pageSize: 20 }),
    queryFn: () => listEmployees({ search: debounced || undefined, page: 1, pageSize: 20 }),
  });
  const catalogue = useQuery({ queryKey: rbacKeys.permissions, queryFn: listPermissions });
  const projects = useQuery({ queryKey: projectsQueryKey, queryFn: listProjects });
  const access = useQuery({
    queryKey: rbacKeys.access(employee?.id ?? ''),
    queryFn: () => getEffectiveAccess(employee?.id ?? ''),
    enabled: Boolean(employee),
  });
  const needsProject =
    permission &&
    isPermissionKey(permission.key) &&
    PERMISSION_CATALOG[permission.key].scope === 'project';

  const run = async () => {
    if (!employee || !permission) return;
    setChecking(true);
    try {
      setResult(
        await checkAccess(
          employee.id,
          permission.key,
          needsProject ? projectId || undefined : undefined,
        ),
      );
    } finally {
      setChecking(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Paper elevation={0} sx={panelSx}>
        <Typography variant="subtitle1" gutterBottom>
          {text.checkTitle}
        </Typography>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr auto' },
            gap: 2,
            alignItems: 'center',
          }}
        >
          <Autocomplete
            options={people.data?.items ?? []}
            value={employee}
            onChange={(_event, value) => {
              setEmployee(value);
              setResult(null);
            }}
            onInputChange={(_event, value) => setSearch(value)}
            getOptionLabel={(option) => `${personName(option)} (${option.email})`}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            filterOptions={(options) => options}
            renderInput={(params) => <TextField {...params} label={text.employee} size="small" />}
          />
          <Autocomplete
            options={catalogue.data ?? []}
            value={permission}
            onChange={(_event, value) => {
              setPermission(value);
              setResult(null);
            }}
            groupBy={(option) => option.module}
            getOptionLabel={(option) => `${option.label} (${option.key})`}
            isOptionEqualToValue={(option, value) => option.key === value.key}
            renderInput={(params) => <TextField {...params} label={text.permission} size="small" />}
          />
          <TextField
            select
            size="small"
            label={text.projectOptional}
            value={projectId}
            disabled={!needsProject}
            onChange={(event) => {
              setProjectId(event.target.value);
              setResult(null);
            }}
          >
            {(projects.data ?? []).map((project) => (
              <MenuItem key={project.id} value={project.id}>
                {project.name}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="contained"
            disabled={!employee || !permission || checking}
            onClick={() => void run()}
          >
            {text.check}
          </Button>
        </Box>
        {result && (
          <Alert severity={result.allowed ? 'success' : 'warning'} sx={{ mt: 2 }}>
            <strong>{result.allowed ? text.allowed : text.denied}.</strong> {result.reason}
          </Alert>
        )}
      </Paper>
      <Paper elevation={0} sx={panelSx}>
        <Typography variant="subtitle1" gutterBottom>
          {text.summaryTitle}
        </Typography>
        {!employee && <Typography color="text.secondary">{text.pickEmployee}</Typography>}
        {employee && (access.isPending || catalogue.isPending) && (
          <Skeleton variant="rounded" height={160} />
        )}
        {access.data && catalogue.data && (
          <EffectiveAccessView access={access.data} catalogue={catalogue.data} />
        )}
      </Paper>
    </Box>
  );
}
