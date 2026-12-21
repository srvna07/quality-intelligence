import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Add from '@mui/icons-material/Add';
import Download from '@mui/icons-material/Download';
import Route from '@mui/icons-material/AltRoute';
import UploadFile from '@mui/icons-material/UploadFile';
import {
  NAV_LABELS,
  PERMISSIONS,
  SKILL_DOMAINS,
  SKILL_DOMAIN_LABELS,
  SKILL_KINDS,
  SKILL_KIND_LABELS,
  SKILL_TOOL_STATUS_LABELS,
  skillDetailRoute,
  type PastelKey,
  type SkillDomain,
  type SkillKind,
} from '@quality-intelligence/shared/tokens';
import type { SkillSummary } from '@quality-intelligence/shared/types';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { QiLoader } from '../components/qi-loader';
import { SkillCreateDialog } from '../components/skills/skill-create-dialog';
import { SkillRouteDialog } from '../components/skills/skill-route-dialog';
import { Panel, panelGridSx } from '../components/ui/panel';
import { StatTile, statGridSx } from '../components/ui/stat-tile';
import { ToneChip, scoreAccent } from '../components/ui/tone-chip';
import { toneChipSx } from '../components/tone-chip-styles';
import { messages } from '../config/messages';
import { skillsMessages } from '../config/skills-messages';
import {
  downloadSkillExport,
  exportSkills,
  getSkillDashboard,
  getSkillEvaluation,
  listSkillTools,
  listSkills,
  skillKeys,
  skillsQueryKey,
} from '../lib/skills-api';
import { useAppSelector, useAuthUser } from '../store';
import { cardGridSx } from './list-page-styles';
import { skillCardSx, skillChipsSx, skillNameSx } from './skills-page-styles';

const text = skillsMessages;
type StatusFilter = 'all' | 'active' | 'inactive' | 'review';

const DOMAIN_ACCENTS: Record<SkillDomain, PastelKey> = {
  requirements: 'sky',
  'test-design': 'lavender',
  functional: 'mint',
  api: 'peach',
  'ui-automation': 'rose',
  performance: 'lemon',
  security: 'rose',
  accessibility: 'mint',
  mobile: 'sky',
  data: 'peach',
  'ai-testing': 'lavender',
  'defect-release': 'lemon',
  standards: 'sky',
};

const matches = (skill: SkillSummary, search: string) => {
  if (!search) return true;
  const haystack =
    `${skill.name} ${skill.description} ${skill.category ?? ''} ${skill.slug}`.toLowerCase();
  return search
    .toLowerCase()
    .split(/\s+/)
    .every((word) => haystack.includes(word));
};

export default function SkillsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, user } = useAuthUser();
  const canManage = can(PERMISSIONS.skillsManage);
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const [search, setSearch] = useState('');
  const [domain, setDomain] = useState<SkillDomain | 'all'>('all');
  const [kind, setKind] = useState<SkillKind | 'all'>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [dialog, setDialog] = useState<'create' | 'import' | 'route' | null>(null);

  const skills = useQuery({ queryKey: skillKeys.list(projectId), queryFn: listSkills });
  const dashboard = useQuery({
    queryKey: skillKeys.dashboard(projectId),
    queryFn: getSkillDashboard,
  });
  const tools = useQuery({ queryKey: skillKeys.tools, queryFn: listSkillTools });
  const evaluation = useQuery({
    queryKey: skillKeys.evaluation(projectId),
    queryFn: getSkillEvaluation,
  });
  const exportAll = useMutation({
    mutationFn: () => exportSkills(),
    onSuccess: (data) => downloadSkillExport(data, 'quality-intelligence-skills.json'),
  });

  const filtered = useMemo(
    () =>
      (skills.data ?? []).filter(
        (skill) =>
          matches(skill, search.trim()) &&
          (domain === 'all' || skill.domain === domain) &&
          (kind === 'all' || skill.kind === kind) &&
          (status === 'all' ||
            (status === 'active' && skill.isActive) ||
            (status === 'inactive' && !skill.isActive) ||
            (status === 'review' && (skill.pendingReview || skill.qualityScore < 60))),
      ),
    [skills.data, search, domain, kind, status],
  );
  const groups = useMemo(() => {
    const byDomain = new Map<string, SkillSummary[]>();
    for (const skill of filtered) {
      const key = skill.domain ?? 'standards';
      byDomain.set(key, [...(byDomain.get(key) ?? []), skill]);
    }
    return SKILL_DOMAINS.filter((key) => byDomain.has(key)).map((key) => ({
      domain: key,
      skills: byDomain.get(key)!,
    }));
  }, [filtered]);

  const stats = dashboard.data;

  return (
    <>
      <PageHeader
        title={NAV_LABELS.skills}
        subtitle={text.subtitle}
        actions={
          <>
            <Button variant="outlined" startIcon={<Route />} onClick={() => setDialog('route')}>
              {text.actions.preview}
            </Button>
            <Button
              variant="outlined"
              startIcon={<Download />}
              disabled={exportAll.isPending}
              onClick={() => exportAll.mutate()}
            >
              {text.actions.exportAll}
            </Button>
            {canManage && (
              <>
                <Button
                  variant="outlined"
                  startIcon={<UploadFile />}
                  onClick={() => setDialog('import')}
                >
                  {text.actions.import}
                </Button>
                <Button variant="contained" startIcon={<Add />} onClick={() => setDialog('create')}>
                  {text.actions.newSkill}
                </Button>
              </>
            )}
          </>
        }
      />

      {stats && (
        <Box sx={statGridSx}>
          <StatTile label={text.tiles.total} value={stats.total} accent="lavender" />
          <StatTile
            label={text.tiles.active}
            value={`${stats.active} / ${stats.total}`}
            accent="mint"
            progress={stats.total > 0 ? (stats.active / stats.total) * 100 : null}
          />
          <StatTile label={text.tiles.executions} value={stats.executions30d} accent="sky" />
          <StatTile
            label={text.tiles.successRate}
            value={stats.successRate === null ? text.tiles.noRuns : `${stats.successRate}%`}
            accent="peach"
            progress={stats.successRate}
          />
          <StatTile label={text.tiles.needsReview} value={stats.needsReview.length} accent="rose" />
        </Box>
      )}

      {stats && (
        <Box sx={{ ...(panelGridSx(300) as object), my: 3 }}>
          <Panel title={text.panels.needsReview}>
            {stats.needsReview.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                {text.panels.needsReviewEmpty}
              </Typography>
            )}
            {stats.needsReview.slice(0, 6).map((item) => (
              <ButtonBase
                key={item.id}
                onClick={() => navigate(skillDetailRoute(item.id))}
                sx={{ justifyContent: 'space-between', textAlign: 'left', gap: 1 }}
              >
                <Typography variant="body2">{item.name}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {item.reason}
                </Typography>
              </ButtonBase>
            ))}
          </Panel>
          <Panel title={text.panels.topUsed}>
            {stats.topUsed.length === 0 && (
              <Typography variant="body2" color="text.secondary">
                {text.panels.topUsedEmpty}
              </Typography>
            )}
            {stats.topUsed.map((item) => (
              <Box key={item.id} sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                <Typography variant="body2">{item.name}</Typography>
                <Typography variant="body2" fontWeight={700}>
                  {item.count}
                </Typography>
              </Box>
            ))}
          </Panel>
          <Panel
            title={text.panels.evaluation}
            subtitle={
              evaluation.data
                ? text.panels.evaluationQuality(evaluation.data.averageQuality)
                : undefined
            }
          >
            {evaluation.data && (
              <Typography variant="body2">
                {text.panels.evaluationResult(evaluation.data.passed, evaluation.data.cases)}
              </Typography>
            )}
            <Typography variant="subtitle2">{text.panels.tools}</Typography>
            <Box sx={skillChipsSx}>
              {tools.data?.map((tool) => (
                <Chip
                  key={tool.id}
                  size="small"
                  title={tool.detail}
                  label={`${tool.name}: ${SKILL_TOOL_STATUS_LABELS[tool.status]}`}
                  color={tool.status === 'available' ? 'success' : 'default'}
                  variant={tool.status === 'available' ? 'filled' : 'outlined'}
                />
              ))}
            </Box>
          </Panel>
        </Box>
      )}

      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 2 }}>
        <TextField
          size="small"
          label={text.filters.search}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          sx={{ minWidth: 240, flex: 1 }}
        />
        <TextField
          select
          size="small"
          label={text.filters.domain}
          value={domain}
          onChange={(event) => setDomain(event.target.value as SkillDomain | 'all')}
          sx={{ minWidth: 200 }}
        >
          <MenuItem value="all">{text.filters.all}</MenuItem>
          {SKILL_DOMAINS.map((value) => (
            <MenuItem key={value} value={value}>
              {SKILL_DOMAIN_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label={text.filters.kind}
          value={kind}
          onChange={(event) => setKind(event.target.value as SkillKind | 'all')}
          sx={{ minWidth: 170 }}
        >
          <MenuItem value="all">{text.filters.all}</MenuItem>
          {SKILL_KINDS.map((value) => (
            <MenuItem key={value} value={value}>
              {SKILL_KIND_LABELS[value]}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label={text.filters.status}
          value={status}
          onChange={(event) => setStatus(event.target.value as StatusFilter)}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="all">{text.filters.all}</MenuItem>
          <MenuItem value="active">{text.filters.active}</MenuItem>
          <MenuItem value="inactive">{text.filters.inactive}</MenuItem>
          <MenuItem value="review">{text.filters.review}</MenuItem>
        </TextField>
      </Box>

      {skills.isPending && <QiLoader />}
      {skills.isError && (
        <LoadErrorAlert
          message={messages.skills.loadError}
          onRetry={skills.refetch}
          isRetrying={skills.isFetching}
        />
      )}
      {skills.data && groups.length === 0 && (
        <Typography color="text.secondary">{text.filters.empty}</Typography>
      )}
      {groups.map((group) => (
        <Box key={group.domain} component="section" sx={{ mb: 3 }}>
          <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
            {SKILL_DOMAIN_LABELS[group.domain]}{' '}
            <Typography component="span" color="text.secondary">
              ({group.skills.length})
            </Typography>
          </Typography>
          <Box sx={cardGridSx}>
            {group.skills.map((skill) => {
              const accent = DOMAIN_ACCENTS[group.domain];
              return (
                <ButtonBase
                  key={skill.id}
                  component="div"
                  onClick={() => navigate(skillDetailRoute(skill.id))}
                  sx={skillCardSx(accent, skill.isActive)}
                >
                  <Typography variant="subtitle1" sx={skillNameSx}>
                    {skill.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {skill.description}
                  </Typography>
                  <Box sx={skillChipsSx}>
                    <Chip
                      size="small"
                      label={SKILL_KIND_LABELS[skill.kind]}
                      sx={toneChipSx(accent)}
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      label={messages.skills.versionLabel(skill.activeVersion, skill.latestVersion)}
                    />
                    <Chip
                      size="small"
                      color={skill.isActive ? 'success' : 'default'}
                      label={skill.isActive ? messages.skills.active : messages.skills.inactive}
                    />
                    <ToneChip
                      label={text.card.quality(skill.qualityScore)}
                      accent={scoreAccent(skill.qualityScore)}
                    />
                    {skill.usage.executions > 0 && (
                      <Chip
                        size="small"
                        variant="outlined"
                        label={text.card.uses(skill.usage.executions)}
                      />
                    )}
                    {skill.pendingReview && (
                      <Chip size="small" color="warning" label={text.card.pending} />
                    )}
                    {skill.scope === 'project' && (
                      <Chip
                        size="small"
                        color="info"
                        variant="outlined"
                        label={text.card.project}
                      />
                    )}
                  </Box>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>
      ))}

      <SkillRouteDialog open={dialog === 'route'} onClose={() => setDialog(null)} />
      <SkillCreateDialog
        open={dialog === 'create' || dialog === 'import'}
        mode={dialog === 'import' ? 'import' : 'create'}
        isAdmin={user?.role === 'admin'}
        onClose={() => setDialog(null)}
        onCreated={(skill) => {
          void queryClient.invalidateQueries({ queryKey: skillsQueryKey });
          navigate(skillDetailRoute(skill.id));
        }}
      />
    </>
  );
}
