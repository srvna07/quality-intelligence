import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TablePagination from '@mui/material/TablePagination';
import TableRow from '@mui/material/TableRow';
import {
  AUDIT_PAGE_SIZE,
  NAV_ACCENTS,
  NAV_LABELS,
  PERMISSIONS,
} from '@quality-intelligence/shared/tokens';
import { EmptyStateCard } from '../components/empty-state-card';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { messages } from '../config/messages';
import { auditLogsQueryKey, listAuditLogs } from '../lib/audit-api';
import { formatDateTime } from '../lib/format-date';
import { useAppSelector, useAuthUser } from '../store';
import { tableContainerSx } from './list-page-styles';
import { auditCodeSx } from './audit-log-page-styles';

const PAGE_PARAM = 'page';
const SKELETON_HEIGHT = 240;

export default function AuditLogPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId) ?? undefined;
  const { can } = useAuthUser();
  const canRead = can(PERMISSIONS.auditRead);
  const [searchParams, setSearchParams] = useSearchParams();
  const page = Math.max(1, Number(searchParams.get(PAGE_PARAM)) || 1);
  const query = { projectId, page, pageSize: AUDIT_PAGE_SIZE };

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: auditLogsQueryKey(query),
    queryFn: () => listAuditLogs(query),
    enabled: canRead,
  });

  const header = <PageHeader title={NAV_LABELS.auditLog} subtitle={messages.audit.subtitle} />;
  if (!canRead) {
    return (
      <>
        {header}
        <Alert severity="info">{messages.audit.noAccess}</Alert>
      </>
    );
  }

  return (
    <>
      {header}
      {isPending && <Skeleton variant="rounded" height={SKELETON_HEIGHT} />}
      {isError && (
        <LoadErrorAlert
          message={messages.audit.loadError}
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}
      {data?.total === 0 && (
        <EmptyStateCard
          title={messages.audit.emptyTitle}
          message={messages.placeholders.auditLog}
          accent={NAV_ACCENTS.auditLog}
        />
      )}
      {data && data.total > 0 && (
        <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
          <Table size="small" aria-label={messages.audit.tableLabel}>
            <TableHead>
              <TableRow>
                <TableCell>{messages.audit.columns.time}</TableCell>
                <TableCell>{messages.audit.columns.user}</TableCell>
                <TableCell>{messages.audit.columns.action}</TableCell>
                <TableCell>{messages.audit.columns.route}</TableCell>
                <TableCell align="right">{messages.audit.columns.status}</TableCell>
                <TableCell>{messages.audit.columns.requestId}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.items.map((entry) => (
                <TableRow key={entry.id}>
                  <TableCell>{formatDateTime(entry.createdAt)}</TableCell>
                  <TableCell>{entry.userEmail ?? messages.audit.system}</TableCell>
                  <TableCell>{entry.action}</TableCell>
                  <TableCell sx={auditCodeSx}>{`${entry.method} ${entry.route}`}</TableCell>
                  <TableCell align="right">{entry.statusCode}</TableCell>
                  <TableCell sx={auditCodeSx}>{entry.requestId}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <TablePagination
            component="div"
            count={data.total}
            page={page - 1}
            rowsPerPage={AUDIT_PAGE_SIZE}
            rowsPerPageOptions={[AUDIT_PAGE_SIZE]}
            onPageChange={(_event, next) => setSearchParams({ [PAGE_PARAM]: String(next + 1) })}
          />
        </TableContainer>
      )}
    </>
  );
}
