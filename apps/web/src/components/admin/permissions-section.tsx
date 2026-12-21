import { Fragment, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import CheckOutlined from '@mui/icons-material/CheckOutlined';
import {
  PERMISSION_SCOPE_LABELS,
  PERMISSION_SCOPES,
  type PermissionScope,
} from '@quality-intelligence/shared/tokens';
import { LoadErrorAlert } from '../load-error-alert';
import { SearchField } from '../search-field';
import { visuallyHiddenSx } from '../visually-hidden-styles';
import { adminMessages } from '../../config/admin-messages';
import { listPermissions, listRoles, rbacKeys } from '../../lib/rbac-api';
import { tableContainerSx } from '../../pages/list-page-styles';
import { groupPermissions } from './permission-picker';

const text = adminMessages.matrix;

/** Every role side by side against every permission, to compare access at a glance. */
export function PermissionsSection() {
  const [scope, setScope] = useState<PermissionScope>('project');
  const [search, setSearch] = useState('');
  const roles = useQuery({ queryKey: rbacKeys.roles, queryFn: () => listRoles() });
  const catalogue = useQuery({ queryKey: rbacKeys.permissions, queryFn: listPermissions });
  const groups = useMemo(
    () => groupPermissions(catalogue.data ?? [], scope, search),
    [catalogue.data, scope, search],
  );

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
  const columns = roles.data.filter((role) => role.scope === scope);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={scope}
          onChange={(_event, value: PermissionScope | null) => value && setScope(value)}
          aria-label={text.scopeLabel}
        >
          {PERMISSION_SCOPES.map((value) => (
            <ToggleButton key={value} value={value}>
              {PERMISSION_SCOPE_LABELS[value]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <SearchField value={search} onChange={setSearch} placeholder={text.search} />
      </Box>
      {groups.length === 0 && <Typography color="text.secondary">{text.noMatch}</Typography>}
      <TableContainer component={Paper} elevation={0} sx={{ ...tableContainerSx, maxHeight: 640 }}>
        <Table size="small" stickyHeader aria-label={text.tableLabel}>
          <TableHead>
            <TableRow>
              <TableCell>{text.permission}</TableCell>
              {columns.map((role) => (
                <TableCell key={role.id} align="center" sx={{ minWidth: 96 }}>
                  {role.name}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {groups.map((group) => (
              <Fragment key={group.module}>
                <TableRow>
                  <TableCell colSpan={columns.length + 1} sx={{ bgcolor: 'action.hover' }}>
                    <Typography variant="subtitle2">{group.label}</Typography>
                  </TableCell>
                </TableRow>
                {group.entries.map((entry) => (
                  <TableRow key={entry.key} hover>
                    <TableCell>
                      <Typography variant="body2">{entry.label}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {entry.key}
                      </Typography>
                    </TableCell>
                    {columns.map((role) => (
                      <TableCell key={role.id} align="center">
                        {role.permissions.includes(entry.key) ? (
                          <>
                            <CheckOutlined fontSize="small" color="success" aria-hidden />
                            <Box
                              component="span"
                              sx={visuallyHiddenSx}
                            >{`${role.name}: ${entry.label}`}</Box>
                          </>
                        ) : null}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
