import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import ArrowBack from '@mui/icons-material/ArrowBack';
import History from '@mui/icons-material/History';
import Download from '@mui/icons-material/Download';
import {
  SKILL_KIND_LABELS,
  SKILLS_ROUTE,
  SKILL_VERSION_STATUS_LABELS,
} from '@quality-intelligence/shared/tokens';
import type { SkillDetail, SkillVersion } from '@quality-intelligence/shared/types';
import { CodeEditor } from '../components/code-editor';
import { UnsavedChangesPrompt } from '../components/unsaved-changes-prompt';
import { DiffView } from '../components/diff-view';
import { MarkdownPreview } from '../components/markdown-preview';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { formDialogPaperSx } from '../components/form-dialog-styles';
import { QiLoader } from '../components/qi-loader';
import {
  SkillOverview,
  SkillQualityPanel,
  SkillUsagePanel,
} from '../components/skills/skill-detail-panels';
import { messages } from '../config/messages';
import { skillsMessages } from '../config/skills-messages';
import { getApiErrorMessage } from '../lib/form-errors';
import { formatDateTime } from '../lib/format-date';
import {
  downloadSkillExport,
  exportSkills,
  getSkill,
  listSkillVersions,
  reviewSkillVersion,
  rollbackSkill,
  saveSkillVersion,
  setSkillActive,
  skillQueryKey,
  skillsQueryKey,
  skillVersionsQueryKey,
} from '../lib/skills-api';
import {
  changeNoteSx,
  skillDetailPanelSx,
  skillEditorActionsSx,
  tabsSx,
  versionListSx,
  versionRowSx,
} from './skills-page-styles';
import { useAuthUser } from '../store';

type SkillTab = 'overview' | 'view' | 'edit' | 'history' | 'usage' | 'quality';
const detailText = skillsMessages.detail;

export default function SkillDetailPage() {
  const { skillId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can, user } = useAuthUser();
  const canManage = can('skills:edit');
  const [tab, setTab] = useState<SkillTab>('overview');
  const [savedForReview, setSavedForReview] = useState(false);
  const [draft, setDraft] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [viewing, setViewing] = useState<SkillVersion | null>(null);
  const [comparing, setComparing] = useState<SkillVersion | null>(null);

  const skillQuery = useQuery({
    queryKey: skillQueryKey(skillId),
    queryFn: () => getSkill(skillId),
  });
  const versionsQuery = useQuery({
    queryKey: skillVersionsQueryKey(skillId),
    queryFn: () => listSkillVersions(skillId),
    enabled: tab === 'history' || Boolean(skillQuery.data?.pendingReview),
  });
  const skill = skillQuery.data;
  // Platform (protected) skills are approved by platform admins; the organisation's own by
  // anyone holding skills:approve. The API applies the same rule.
  const isAdmin = can('skills:approve') && (!skill?.isProtected || Boolean(user?.isPlatformAdmin));

  useEffect(() => {
    if (skill) setDraft(skill.content);
  }, [skill]);

  const isDirty = !!skill && draft !== skill.content;

  const refresh = (updated: SkillDetail) => {
    queryClient.setQueryData(skillQueryKey(skillId), updated);
    queryClient.invalidateQueries({ queryKey: skillsQueryKey });
  };

  const save = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: () => saveSkillVersion(skillId, { content: draft, changeNote }),
    onSuccess(updated) {
      refresh(updated);
      setChangeNote('');
      setSavedForReview(updated.pendingReview && updated.content !== draft);
      setDraft(updated.content);
      void queryClient.invalidateQueries({ queryKey: skillVersionsQueryKey(skillId) });
      setTab('view');
    },
  });
  const review = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: ({ versionId, decision }: { versionId: string; decision: 'approve' | 'reject' }) =>
      reviewSkillVersion(skillId, versionId, decision),
    onSuccess(updated) {
      refresh(updated);
      setSavedForReview(false);
      void queryClient.invalidateQueries({ queryKey: skillVersionsQueryKey(skillId) });
    },
  });
  const exportOne = useMutation({
    mutationFn: () => exportSkills(skillId),
    onSuccess: (data) => downloadSkillExport(data, `${skill?.slug ?? 'skill'}.SKILL.md`),
  });
  const toggle = useMutation({
    mutationFn: (isActive: boolean) => setSkillActive(skillId, isActive),
    onSuccess: refresh,
  });
  const rollback = useMutation({
    meta: { successMessage: messages.toasts.saved },
    mutationFn: (versionId: string) => rollbackSkill(skillId, versionId),
    onSuccess: refresh,
  });

  if (skillQuery.isPending) return <QiLoader />;
  if (!skill)
    return (
      <LoadErrorAlert
        message={messages.skills.loadError}
        onRetry={skillQuery.refetch}
        isRetrying={skillQuery.isFetching}
      />
    );

  const actionError =
    getApiErrorMessage(save.error) ??
    getApiErrorMessage(toggle.error) ??
    getApiErrorMessage(rollback.error) ??
    getApiErrorMessage(review.error);

  return (
    <>
      <UnsavedChangesPrompt when={isDirty} />
      <Button startIcon={<ArrowBack />} onClick={() => navigate(SKILLS_ROUTE)}>
        {messages.skills.back}
      </Button>
      <PageHeader
        title={skill.name}
        subtitle={skill.description}
        actions={
          <>
            <Chip label={SKILL_KIND_LABELS[skill.kind]} />
            <Chip
              color="success"
              variant="outlined"
              label={messages.skills.versionLabel(skill.activeVersion, skill.latestVersion)}
            />
            <Button
              variant="outlined"
              startIcon={<Download />}
              disabled={exportOne.isPending}
              onClick={() => exportOne.mutate()}
            >
              {skillsMessages.actions.export}
            </Button>
            {canManage && (
              <Button
                variant={skill.isActive ? 'outlined' : 'contained'}
                color={skill.isActive ? 'error' : 'primary'}
                disabled={toggle.isPending}
                onClick={() => toggle.mutate(!skill.isActive)}
              >
                {skill.isActive ? messages.skills.deactivate : messages.skills.activate}
              </Button>
            )}
          </>
        }
      />
      {!skill.isActive && <Alert severity="warning">{messages.skills.inactiveHint}</Alert>}
      {savedForReview && <Alert severity="info">{detailText.savedForReview}</Alert>}
      {skill.pendingReview && !savedForReview && (
        <Alert severity="info">{detailText.pendingReview}</Alert>
      )}
      {skill.isProtected && canManage && !isAdmin && (
        <Alert severity="info" variant="outlined">
          {detailText.protected}
        </Alert>
      )}
      {actionError && <Alert severity="error">{actionError}</Alert>}

      <Box sx={skillDetailPanelSx}>
        <Tabs value={tab} onChange={(_event, value: SkillTab) => setTab(value)} sx={tabsSx}>
          <Tab value="overview" label={detailText.overviewTab} />
          <Tab value="view" label={messages.skills.viewTab} />
          {canManage && <Tab value="edit" label={messages.skills.editTab} />}
          <Tab value="history" label={messages.skills.historyTab} />
          <Tab value="usage" label={detailText.usageTab} />
          <Tab value="quality" label={detailText.qualityTab} />
        </Tabs>

        {tab === 'overview' && <SkillOverview skill={skill} />}
        {tab === 'usage' && <SkillUsagePanel skillId={skill.id} />}
        {tab === 'quality' && <SkillQualityPanel skillId={skill.id} />}
        {tab === 'view' && <MarkdownPreview content={skill.content} />}

        {tab === 'edit' && (
          <>
            <CodeEditor
              value={draft}
              language="markdown"
              onChange={setDraft}
              ariaLabel={messages.skills.editorLabel}
            />
            <Box sx={skillEditorActionsSx}>
              <TextField
                size="small"
                value={changeNote}
                onChange={(event) => setChangeNote(event.target.value)}
                label={messages.skills.changeNoteLabel}
                sx={changeNoteSx}
              />
              <Button onClick={() => setDraft(skill.content)} disabled={!isDirty || save.isPending}>
                {messages.skills.discard}
              </Button>
              <Button
                variant="contained"
                onClick={() => save.mutate()}
                disabled={!isDirty || save.isPending}
              >
                {save.isPending ? messages.common.saving : messages.skills.saveVersion}
              </Button>
            </Box>
          </>
        )}

        {tab === 'history' && (
          <Box sx={versionListSx}>
            {versionsQuery.isPending && <QiLoader />}
            {versionsQuery.data?.map((version) => {
              const isActive = version.id === skill.activeVersionId;
              return (
                <Box key={version.id} sx={versionRowSx(isActive)}>
                  <Box>
                    <Typography variant="subtitle2">
                      {messages.skills.versionNumber(version.version)}
                      {isActive && ` · ${messages.skills.activeVersion}`}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {formatDateTime(version.createdAt)}
                      {version.changeNote && ` · ${version.changeNote}`}
                      {version.createdByName && ` · ${detailText.by(version.createdByName)}`}
                      {version.reviewedByName &&
                        ` · ${detailText.reviewedBy(version.reviewedByName)}`}
                    </Typography>
                    {version.status !== 'approved' && (
                      <Chip
                        size="small"
                        sx={{ mt: 0.5 }}
                        color={version.status === 'rejected' ? 'default' : 'warning'}
                        label={SKILL_VERSION_STATUS_LABELS[version.status]}
                      />
                    )}
                  </Box>
                  <Box>
                    {isAdmin && version.status === 'pending_review' && (
                      <>
                        <Button
                          size="small"
                          variant="contained"
                          disabled={review.isPending}
                          onClick={() =>
                            review.mutate({ versionId: version.id, decision: 'approve' })
                          }
                        >
                          {skillsMessages.actions.approve}
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          disabled={review.isPending}
                          onClick={() =>
                            review.mutate({ versionId: version.id, decision: 'reject' })
                          }
                        >
                          {skillsMessages.actions.reject}
                        </Button>
                      </>
                    )}
                    <Button size="small" onClick={() => setViewing(version)}>
                      {messages.skills.view}
                    </Button>
                    <Button size="small" disabled={isActive} onClick={() => setComparing(version)}>
                      {messages.skills.compare}
                    </Button>
                    <Button
                      size="small"
                      startIcon={<History />}
                      disabled={
                        !canManage ||
                        isActive ||
                        version.status !== 'approved' ||
                        rollback.isPending ||
                        (skill.scope === 'shared' && !isAdmin)
                      }
                      onClick={() => rollback.mutate(version.id)}
                    >
                      {messages.skills.rollback}
                    </Button>
                  </Box>
                </Box>
              );
            })}
          </Box>
        )}
      </Box>

      <Dialog
        open={comparing !== null}
        onClose={() => setComparing(null)}
        fullWidth
        maxWidth="lg"
        slotProps={{ paper: { sx: formDialogPaperSx } }}
      >
        <DialogTitle>{comparing && messages.skills.compareTitle(comparing.version)}</DialogTitle>
        <DialogContent>
          {comparing && <DiffView before={comparing.content} after={skill.content} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setComparing(null)}>{messages.common.close}</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={viewing !== null}
        onClose={() => setViewing(null)}
        fullWidth
        maxWidth="md"
        slotProps={{ paper: { sx: formDialogPaperSx } }}
      >
        <DialogTitle>{viewing && messages.skills.versionNumber(viewing.version)}</DialogTitle>
        <DialogContent>{viewing && <MarkdownPreview content={viewing.content} />}</DialogContent>
        <DialogActions>
          <Button onClick={() => setViewing(null)}>{messages.common.close}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
