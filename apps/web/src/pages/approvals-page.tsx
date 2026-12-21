import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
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
import {
  APPROVAL_KINDS,
  APPROVAL_KIND_LABELS,
  NAV_ACCENTS,
  NAV_LABELS,
  type ApprovalKind,
} from '@quality-intelligence/shared/tokens';
import type { ApprovalItem } from '@quality-intelligence/shared/types';
import { EmptyStateCard } from '../components/empty-state-card';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { ToneChip } from '../components/ui/tone-chip';
import { messages } from '../config/messages';
import { qualityMessages } from '../config/quality-messages';
import { TEST_DESIGN_PARAMS } from '../config/routes';
import { formatDateTime } from '../lib/format-date';
import { getApprovals, qualityKeys } from '../lib/quality-api';
import { useAppSelector } from '../store';
import { tableContainerSx } from './list-page-styles';

const text = qualityMessages.approvals;

/** Where each item is reviewed, with the filter that page expects. */
const reviewLink = (item: ApprovalItem) => {
  if (!item.link.param) return item.link.route;
  const name =
    item.kind === 'scenario' ? TEST_DESIGN_PARAMS.requirement : TEST_DESIGN_PARAMS.scenario;
  return `${item.link.route}?${new URLSearchParams({ [name]: item.link.param })}`;
};

export default function ApprovalsPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const [kind, setKind] = useState<ApprovalKind | 'all'>('all');
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: qualityKeys.approvals(projectId),
    queryFn: getApprovals,
    enabled: Boolean(projectId),
  });
  const items = (data?.items ?? []).filter((item) => kind === 'all' || item.kind === kind);

  return (
    <>
      <PageHeader title={NAV_LABELS.approvals} subtitle={text.subtitle} />
      {isPending && <Skeleton variant="rounded" height={240} />}
      {isError && (
        <LoadErrorAlert message={text.loadError} onRetry={refetch} isRetrying={isFetching} />
      )}
      {data && data.total === 0 && (
        <EmptyStateCard
          title={text.emptyTitle}
          message={messages.placeholders.approvals}
          description={text.empty}
          accent={NAV_ACCENTS.approvals}
        />
      )}
      {data && data.total > 0 && (
        <>
          <ToggleButtonGroup
            exclusive
            size="small"
            value={kind}
            onChange={(_, value: ApprovalKind | 'all' | null) => value && setKind(value)}
            sx={{ mb: 2, flexWrap: 'wrap' }}
          >
            <ToggleButton value="all">{`${text.all} (${data.total})`}</ToggleButton>
            {APPROVAL_KINDS.map((value) => (
              <ToggleButton key={value} value={value}>
                {`${APPROVAL_KIND_LABELS[value]} (${data.counts[value]})`}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
          <TableContainer component={Paper} elevation={0} sx={tableContainerSx}>
            <Table size="small" aria-label={text.tableLabel}>
              <TableHead>
                <TableRow>
                  <TableCell>{text.columns.kind}</TableCell>
                  <TableCell>{text.columns.item}</TableCell>
                  <TableCell>{text.columns.origin}</TableCell>
                  <TableCell>{text.columns.created}</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={`${item.kind}-${item.id}`}>
                    <TableCell>{APPROVAL_KIND_LABELS[item.kind]}</TableCell>
                    <TableCell sx={{ maxWidth: 420 }}>
                      <Typography variant="body2" fontWeight={600}>
                        {item.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {item.detail}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <ToneChip
                        label={text.origins[item.origin]}
                        accent={item.origin === 'ai' ? 'lavender' : 'sky'}
                      />
                    </TableCell>
                    <TableCell>{formatDateTime(item.createdAt)}</TableCell>
                    <TableCell align="right">
                      <Box>
                        <Button size="small" component={RouterLink} to={reviewLink(item)}>
                          {text.open}
                        </Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </>
  );
}
