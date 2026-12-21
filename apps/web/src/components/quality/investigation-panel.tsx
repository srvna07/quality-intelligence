import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import LinearProgress from '@mui/material/LinearProgress';
import Link from '@mui/material/Link';
import Typography from '@mui/material/Typography';
import {
  DEFECTS_ROUTE,
  FAILURE_CATEGORY_LABELS,
  type PastelKey,
} from '@quality-intelligence/shared/tokens';
import { qualityMessages } from '../../config/quality-messages';
import { formatDateTime } from '../../lib/format-date';
import { getLatestInvestigation, investigateRun, qualityKeys } from '../../lib/quality-api';
import { useAiAction } from '../../lib/use-ai-action';
import { Panel } from '../ui/panel';
import { ToneChip } from '../ui/tone-chip';

const text = qualityMessages.investigation;
const CONFIDENCE_ACCENTS: Record<string, PastelKey> = {
  high: 'mint',
  medium: 'lemon',
  low: 'rose',
};

/** Runs the failure investigation agent on a failed run and shows what it found. */
export function InvestigationPanel({ runId }: { runId: string }) {
  const [allowHealing, setAllowHealing] = useState(true);
  const key = qualityKeys.investigation(runId);
  const { data: analysis, isPending } = useQuery({
    queryKey: key,
    queryFn: () => getLatestInvestigation(runId),
  });
  const investigate = useAiAction((heal: boolean) => investigateRun(runId, heal), {
    invalidate: [key],
    success: text.done,
  });

  return (
    <Panel
      title={text.title}
      subtitle={analysis ? formatDateTime(analysis.createdAt) : undefined}
      actions={
        <Button
          size="small"
          variant="contained"
          disabled={investigate.isPending}
          onClick={() => investigate.mutate(allowHealing)}
        >
          {analysis ? text.rerun : text.run}
        </Button>
      }
    >
      <FormControlLabel
        control={
          <Checkbox
            size="small"
            checked={allowHealing}
            onChange={(event) => setAllowHealing(event.target.checked)}
          />
        }
        label={<Typography variant="body2">{text.allowHealing}</Typography>}
      />
      {(isPending || investigate.isPending) && <LinearProgress />}
      {!isPending && !analysis && !investigate.isPending && (
        <Typography variant="body2" color="text.secondary">
          {text.none}
        </Typography>
      )}
      {analysis && (
        <>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            <ToneChip label={FAILURE_CATEGORY_LABELS[analysis.category]} accent="lavender" />
            <ToneChip
              label={`${text.confidence}: ${analysis.confidence}`}
              accent={CONFIDENCE_ACCENTS[analysis.confidence] ?? 'sky'}
            />
            <ToneChip
              label={qualityMessages.insights.flakiness(analysis.flakinessScore)}
              accent="sky"
            />
          </Box>
          <Typography variant="body2">{analysis.summary}</Typography>
          <Box>
            <Typography variant="subtitle2" component="h3">
              {text.rootCause}
            </Typography>
            <Typography variant="body2">{analysis.rootCause}</Typography>
          </Box>
          <Bullets title={text.evidence} items={analysis.evidence} />
          <Bullets title={text.nextSteps} items={analysis.recommendations} />
          {analysis.defectId && (
            <Alert severity="info">
              <Link component={RouterLink} to={DEFECTS_ROUTE}>
                {text.defectDrafted}
              </Link>
            </Alert>
          )}
          {analysis.proposalId && <Alert severity="success">{text.fixProposed}</Alert>}
        </>
      )}
    </Panel>
  );
}

function Bullets({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <Box>
      <Typography variant="subtitle2" component="h3">
        {title}
      </Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {items.map((item, index) => (
          <Typography key={index} component="li" variant="body2">
            {item}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}
