import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import ReportProblemOutlined from '@mui/icons-material/ReportProblemOutlined';
import {
  NAV_LABELS,
  PRIORITY_LABELS,
  READINESS_VERDICT_LABELS,
  type GateStatus,
  type PastelKey,
  type ReadinessVerdict,
} from '@quality-intelligence/shared/tokens';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { Panel, panelGridSx } from '../components/ui/panel';
import { PRIORITY_TONES, ToneChip, scoreAccent } from '../components/ui/tone-chip';
import { qualityMessages } from '../config/quality-messages';
import { formatDateTime } from '../lib/format-date';
import { getReleaseReadiness, qualityKeys } from '../lib/quality-api';
import { useAppSelector } from '../store';

const text = qualityMessages.readiness;

const VERDICT_SEVERITY: Record<ReadinessVerdict, 'success' | 'warning' | 'error'> = {
  ready: 'success',
  at_risk: 'warning',
  blocked: 'error',
};
const GATE_ICONS: Record<GateStatus, ReactElement> = {
  pass: <CheckCircleOutline color="success" />,
  warn: <ReportProblemOutlined color="warning" />,
  fail: <CancelOutlined color="error" />,
};
const riskAccent = (score: number): PastelKey =>
  score >= 60 ? 'rose' : score >= 35 ? 'lemon' : 'mint';

export default function ReleaseReadinessPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: qualityKeys.readiness(projectId),
    queryFn: getReleaseReadiness,
    enabled: Boolean(projectId),
  });

  return (
    <>
      <PageHeader
        title={NAV_LABELS.releaseReadiness}
        subtitle={text.subtitle}
        actions={
          <Button variant="outlined" onClick={() => void refetch()} disabled={isFetching}>
            {text.refresh}
          </Button>
        }
      />
      {isPending && <Skeleton variant="rounded" height={240} />}
      {isError && (
        <LoadErrorAlert message={text.loadError} onRetry={refetch} isRetrying={isFetching} />
      )}
      {data && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Alert
            severity={VERDICT_SEVERITY[data.verdict]}
            action={
              data.qualityScore !== null && (
                <ToneChip
                  label={`Score ${data.qualityScore}`}
                  accent={scoreAccent(data.qualityScore)}
                />
              )
            }
          >
            <Typography variant="subtitle1" component="p" fontWeight={700}>
              {READINESS_VERDICT_LABELS[data.verdict]}
            </Typography>
            <Typography variant="caption">
              {text.generated} {formatDateTime(data.generatedAt)}
            </Typography>
          </Alert>
          <Box sx={panelGridSx(380)}>
            <Panel title={text.gatesTitle}>
              <List dense disablePadding aria-label={text.gatesTitle}>
                {data.gates.map((gate) => (
                  <ListItem key={gate.key} disableGutters alignItems="flex-start">
                    <ListItemIcon
                      sx={{ minWidth: 36, mt: 0.5 }}
                      aria-label={text.gateStatus[gate.status]}
                    >
                      {GATE_ICONS[gate.status]}
                    </ListItemIcon>
                    <ListItemText primary={gate.label} secondary={gate.detail} />
                  </ListItem>
                ))}
              </List>
            </Panel>
            <Panel title={text.regressionTitle} subtitle={text.regressionHelp}>
              {data.regression.length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  {text.noRequirements}
                </Typography>
              )}
              <Box component="ol" sx={{ m: 0, pl: 2.5, display: 'grid', gap: 1.25 }}>
                {data.regression.map((item) => (
                  <li key={item.requirementId}>
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Typography variant="body2" fontWeight={600}>
                        {item.title}
                      </Typography>
                      <ToneChip
                        label={`${text.risk} ${item.riskScore}`}
                        accent={riskAccent(item.riskScore)}
                      />
                      <ToneChip
                        label={PRIORITY_LABELS[item.priority]}
                        accent={PRIORITY_TONES[item.priority] ?? 'sky'}
                      />
                      {!item.automated && <ToneChip label={text.notAutomated} accent="sky" />}
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      {item.reasons.join(' · ')}
                    </Typography>
                  </li>
                ))}
              </Box>
            </Panel>
          </Box>
        </Box>
      )}
    </>
  );
}
