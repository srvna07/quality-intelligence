import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import {
  SKILL_AGENT_LABELS,
  SKILL_DOMAIN_LABELS,
  SKILL_SCOPE_LABELS,
  SKILL_STAGE_LABELS,
  SKILL_TOOL_STATUS_LABELS,
  skillDetailRoute,
} from '@quality-intelligence/shared/tokens';
import type { SkillDetail, SkillReference } from '@quality-intelligence/shared/types';
import { QiLoader } from '../qi-loader';
import { Panel, panelGridSx } from '../ui/panel';
import { StatTile, statGridSx } from '../ui/stat-tile';
import { ToneChip, scoreAccent } from '../ui/tone-chip';
import { skillsMessages } from '../../config/skills-messages';
import { formatDateTime } from '../../lib/format-date';
import {
  getSkillQuality,
  getSkillUsage,
  skillQualityQueryKey,
  skillUsageQueryKey,
} from '../../lib/skills-api';

const text = skillsMessages.detail;
const chipRowSx = { display: 'flex', gap: 0.75, flexWrap: 'wrap' } as const;

function ChipList({ items }: { items: string[] }) {
  if (items.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        {text.none}
      </Typography>
    );
  }
  return (
    <Box sx={chipRowSx}>
      {items.map((item) => (
        <Chip key={item} size="small" variant="outlined" label={item} />
      ))}
    </Box>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box>
      <Typography variant="subtitle2" gutterBottom>
        {label}
      </Typography>
      {children}
    </Box>
  );
}

function References({ items }: { items: SkillReference[] }) {
  const navigate = useNavigate();
  if (items.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        {text.none}
      </Typography>
    );
  }
  return (
    <Box sx={chipRowSx}>
      {items.map((item) => (
        <Chip
          key={item.slug}
          size="small"
          label={item.name ?? item.slug}
          color={item.available ? 'primary' : 'default'}
          variant="outlined"
          onClick={item.id ? () => navigate(skillDetailRoute(item.id!)) : undefined}
        />
      ))}
    </Box>
  );
}

/** Where a skill applies: domain, steps, agents, tools with availability, standards, links. */
export function SkillOverview({ skill }: { skill: SkillDetail }) {
  return (
    <Box sx={panelGridSx(320)}>
      <Panel>
        <Field label={text.domain}>
          <Typography variant="body2">
            {skill.domain ? SKILL_DOMAIN_LABELS[skill.domain] : text.none}
            {skill.category && ` · ${skill.category}`}
          </Typography>
        </Field>
        <Field label={text.scope}>
          <Typography variant="body2">{SKILL_SCOPE_LABELS[skill.scope]}</Typography>
        </Field>
        <Field label={text.stages}>
          <ChipList items={skill.stages.map((stage) => SKILL_STAGE_LABELS[stage])} />
        </Field>
        <Field label={text.agents}>
          <ChipList items={skill.agents.map((agent) => SKILL_AGENT_LABELS[agent])} />
        </Field>
      </Panel>
      <Panel>
        <Field label={text.tools}>
          {skill.toolAvailability.length === 0 ? (
            <Typography variant="body2" color="text.secondary">
              {text.none}
            </Typography>
          ) : (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              {skill.toolAvailability.map((tool) => (
                <Box key={tool.id} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <ToneChip
                    label={SKILL_TOOL_STATUS_LABELS[tool.status]}
                    accent={tool.status === 'available' ? 'mint' : 'lemon'}
                  />
                  <Typography variant="body2">{tool.name}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {tool.detail}
                  </Typography>
                </Box>
              ))}
            </Box>
          )}
        </Field>
        <Field label={text.standards}>
          <ChipList items={skill.standards} />
        </Field>
        <Field label={text.inputs}>
          <ChipList items={skill.inputs} />
        </Field>
      </Panel>
      <Panel>
        <Field label={text.dependsOn}>
          <References items={skill.dependsOn} />
        </Field>
        <Field label={text.usedBy}>
          <References items={skill.usedBy} />
        </Field>
        <Field label={text.keywords}>
          <ChipList items={skill.keywords} />
        </Field>
      </Panel>
    </Box>
  );
}

/** Execution statistics and the most recent AI steps that loaded the skill. */
export function SkillUsagePanel({ skillId }: { skillId: string }) {
  const { data, isPending } = useQuery({
    queryKey: skillUsageQueryKey(skillId),
    queryFn: () => getSkillUsage(skillId),
  });
  if (isPending || !data) return <QiLoader />;
  const { stats, recent } = data;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box sx={statGridSx}>
        <StatTile label={text.executions} value={stats.executions} accent="lavender" />
        <StatTile label={text.succeeded} value={stats.succeeded} accent="mint" />
        <StatTile label={text.failed} value={stats.failed} accent="rose" />
        <StatTile
          label={text.lastUsed}
          value={stats.lastUsedAt ? formatDateTime(stats.lastUsedAt) : text.never}
          accent="sky"
        />
      </Box>
      <Panel title={text.recent}>
        {recent.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {text.recentEmpty}
          </Typography>
        ) : (
          <Table size="small" aria-label={text.recent}>
            <TableHead>
              <TableRow>
                <TableCell>{text.lastUsed}</TableCell>
                <TableCell>{text.stages}</TableCell>
                <TableCell>{text.versionStatusLabel}</TableCell>
                <TableCell>{text.score}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {recent.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{formatDateTime(row.createdAt)}</TableCell>
                  <TableCell>
                    {SKILL_STAGE_LABELS[row.stage]} · {text.role[row.role]}
                    {row.version !== null && ` · v${row.version}`}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={text.status[row.status]}
                      color={
                        row.status === 'succeeded'
                          ? 'success'
                          : row.status === 'failed'
                            ? 'error'
                            : 'default'
                      }
                    />
                  </TableCell>
                  <TableCell title={row.reasons.join('; ')}>{row.score ?? '–'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </Box>
  );
}

/** Quality score with missing sections, issues, content findings and routing samples. */
export function SkillQualityPanel({ skillId }: { skillId: string }) {
  const { data, isPending } = useQuery({
    queryKey: skillQualityQueryKey(skillId),
    queryFn: () => getSkillQuality(skillId),
  });
  if (isPending || !data) return <QiLoader />;
  return (
    <Box sx={panelGridSx(320)}>
      <Panel
        title={text.score}
        actions={<ToneChip label={text.level[data.level]} accent={scoreAccent(data.score)} />}
      >
        <Typography variant="h4" component="p" fontWeight={700}>
          {data.score}
        </Typography>
        <LinearProgress variant="determinate" value={data.score} aria-label={text.score} />
        <Typography variant="subtitle2">{text.issues}</Typography>
        {data.issues.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {text.noIssues}
          </Typography>
        ) : (
          data.issues.map((issue) => (
            <Typography key={issue} variant="body2">
              {issue}
            </Typography>
          ))
        )}
      </Panel>
      {data.sections.length > 0 && (
        <Panel title={text.sections}>
          {data.sections.map((section) => (
            <Box key={section.name} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              {section.present ? (
                <CheckCircleOutline color="success" fontSize="small" />
              ) : (
                <RadioButtonUnchecked color="disabled" fontSize="small" />
              )}
              <Typography variant="body2">{section.name}</Typography>
            </Box>
          ))}
        </Panel>
      )}
      <Panel title={text.findings}>
        {data.findings.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {text.noFindings}
          </Typography>
        ) : (
          data.findings.map((finding) => (
            <Alert key={finding.rule} severity={finding.severity === 'block' ? 'error' : 'warning'}>
              {finding.message}
            </Alert>
          ))
        )}
        <Typography variant="subtitle2">{text.evaluations}</Typography>
        {data.evaluations.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            {text.noEvaluations}
          </Typography>
        ) : (
          data.evaluations.map((sample) => (
            <Box key={`${sample.stage}-${sample.input}`}>
              <Chip
                size="small"
                color={sample.selected ? 'success' : 'error'}
                label={sample.selected ? text.sampleSelected(sample.rank) : text.sampleMissed}
              />{' '}
              <Typography component="span" variant="body2" color="text.secondary">
                {SKILL_STAGE_LABELS[sample.stage]}: {sample.input}
              </Typography>
            </Box>
          ))
        )}
      </Panel>
    </Box>
  );
}
