import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import {
  DEFECT_SEVERITY_LABELS,
  FAILURE_CATEGORY_LABELS,
  NAV_LABELS,
  PRIORITY_LABELS,
} from '@quality-intelligence/shared/tokens';
import type { InsightItem } from '@quality-intelligence/shared/types';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { Panel, panelGridSx } from '../components/ui/panel';
import { StatTile, statGridSx } from '../components/ui/stat-tile';
import { PRIORITY_TONES, ToneChip, scoreAccent } from '../components/ui/tone-chip';
import { qualityMessages } from '../config/quality-messages';
import { formatDateTime } from '../lib/format-date';
import { getInsights, qualityKeys, summarizeInsights } from '../lib/quality-api';
import { useAiAction } from '../lib/use-ai-action';
import { useAppSelector } from '../store';

const text = qualityMessages.insights;
const percent = (value: number | null) => (value === null ? '—' : `${value}%`);

export default function InsightsPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const key = qualityKeys.insights(projectId);
  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: key,
    queryFn: getInsights,
    enabled: Boolean(projectId),
  });
  const summarize = useAiAction(() => summarizeInsights(), {
    invalidate: [key],
    success: text.summarized,
  });

  const summary = data?.aiSummary;
  const openDefects = data?.openDefectsBySeverity.reduce((sum, item) => sum + item.count, 0) ?? 0;

  return (
    <>
      <PageHeader title={NAV_LABELS.insights} subtitle={text.subtitle} />
      {isPending && <Skeleton variant="rounded" height={260} />}
      {isError && (
        <LoadErrorAlert message={text.loadError} onRetry={refetch} isRetrying={isFetching} />
      )}
      {data && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <Box sx={statGridSx}>
            <StatTile
              label={text.score}
              value={data.qualityScore === null ? '—' : String(data.qualityScore)}
              accent={data.qualityScore === null ? 'sky' : scoreAccent(data.qualityScore)}
              progress={data.qualityScore}
            />
            <StatTile
              label={text.coverage}
              value={percent(data.scoreParts.coverage)}
              accent="sky"
              progress={data.scoreParts.coverage}
            />
            <StatTile
              label={text.passRate}
              value={percent(data.scoreParts.passRate)}
              accent="mint"
              progress={data.scoreParts.passRate}
            />
            <StatTile
              label={text.stability}
              value={percent(data.scoreParts.stability)}
              accent="lavender"
              progress={data.scoreParts.stability}
            />
            <StatTile
              label={text.reviewHealth}
              value={percent(data.scoreParts.reviewHealth)}
              accent="peach"
              progress={data.scoreParts.reviewHealth}
            />
            <StatTile label={text.openDefects} value={openDefects} accent="rose" />
          </Box>

          <Panel
            title={text.summaryTitle}
            subtitle={summary ? formatDateTime(summary.createdAt) : undefined}
            actions={
              <Button
                variant="contained"
                size="small"
                disabled={summarize.isPending}
                onClick={() => summarize.mutate(undefined)}
              >
                {summary ? text.resummarize : text.summarize}
              </Button>
            }
          >
            {summarize.isPending && <LinearProgress />}
            {!summary && !summarize.isPending && <Alert severity="info">{text.noSummary}</Alert>}
            {summary && (
              <>
                <Typography variant="subtitle1" fontWeight={700}>
                  {summary.content.headline}
                </Typography>
                <Typography variant="body2">{summary.content.overallAssessment}</Typography>
                <Box sx={panelGridSx(300)}>
                  <Box>
                    <Typography variant="subtitle2" component="h3" gutterBottom>
                      {text.risks}
                    </Typography>
                    {summary.content.risks.map((risk, index) => (
                      <RatedItem
                        key={index}
                        title={risk.title}
                        detail={risk.detail}
                        level={risk.severity}
                      />
                    ))}
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" component="h3" gutterBottom>
                      {text.actions}
                    </Typography>
                    {summary.content.recommendations.map((item, index) => (
                      <RatedItem
                        key={index}
                        title={item.title}
                        detail={item.detail}
                        level={item.impact}
                      />
                    ))}
                  </Box>
                </Box>
              </>
            )}
          </Panel>

          <Box sx={panelGridSx(300)}>
            <ItemPanel title="Requirements without tests" items={data.untestedRequirements} />
            <ItemPanel title={text.failing} items={data.failingScripts} />
            <ItemPanel title={text.flaky} items={data.flakyScripts} />
            <ItemPanel title={text.stale} items={data.staleScripts} />
            <Panel title="Waiting for review">
              <CountRow label="Test scenarios" value={data.pendingReviews.scenarios} />
              <CountRow label="Test cases" value={data.pendingReviews.testCases} />
              <CountRow label="Script fixes" value={data.pendingReviews.healingProposals} />
              <CountRow label="Draft defects" value={data.pendingReviews.draftDefects} />
            </Panel>
            <Panel title="Failure causes">
              {data.failureCategories.length === 0 && <EmptyLine />}
              {data.failureCategories.map((item) => (
                <CountRow
                  key={item.category}
                  label={FAILURE_CATEGORY_LABELS[item.category]}
                  value={item.count}
                />
              ))}
            </Panel>
            <Panel title="Open defects by severity">
              {data.openDefectsBySeverity.length === 0 && <EmptyLine />}
              {data.openDefectsBySeverity.map((item) => (
                <CountRow
                  key={item.severity}
                  label={DEFECT_SEVERITY_LABELS[item.severity]}
                  value={item.count}
                />
              ))}
            </Panel>
          </Box>
        </Box>
      )}
    </>
  );
}

function RatedItem({
  title,
  detail,
  level,
}: {
  title: string;
  detail: string;
  level: keyof typeof PRIORITY_LABELS;
}) {
  return (
    <Box sx={{ mb: 1.5 }}>
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <ToneChip label={PRIORITY_LABELS[level]} accent={PRIORITY_TONES[level] ?? 'sky'} />
        <Typography variant="body2" fontWeight={600}>
          {title}
        </Typography>
      </Box>
      <Typography variant="body2" color="text.secondary">
        {detail}
      </Typography>
    </Box>
  );
}

function ItemPanel({ title, items }: { title: string; items: readonly InsightItem[] }) {
  return (
    <Panel title={title}>
      {items.length === 0 && <EmptyLine />}
      <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gap: 1 }}>
        {items.map((item) => (
          <li key={item.id}>
            <Typography variant="body2" fontWeight={600}>
              {item.title}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {item.detail}
            </Typography>
          </li>
        ))}
      </Box>
    </Panel>
  );
}

function CountRow({ label, value }: { label: string; value: number }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
      <Typography variant="body2">{label}</Typography>
      <Typography variant="body2" fontWeight={700}>
        {value}
      </Typography>
    </Box>
  );
}

function EmptyLine() {
  return (
    <Typography variant="body2" color="text.secondary">
      {text.none}
    </Typography>
  );
}
