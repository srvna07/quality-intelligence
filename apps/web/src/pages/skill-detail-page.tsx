import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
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
import { PERMISSIONS, SKILL_KIND_LABELS, SKILLS_ROUTE } from '@quality-intelligence/shared/tokens';
import type { SkillDetail, SkillVersion } from '@quality-intelligence/shared/types';
import { CodeEditor } from '../components/code-editor';
import { UnsavedChangesPrompt } from '../components/unsaved-changes-prompt';
import { DiffView } from '../components/diff-view';
import { MarkdownPreview } from '../components/markdown-preview';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { formDialogPaperSx } from '../components/form-dialog-styles';
import { messages } from '../config/messages';
import { getApiErrorMessage } from '../lib/form-errors';
import { formatDateTime } from '../lib/format-date';
import {
  getSkill,
  listSkillVersions,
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

type SkillTab = 'view' | 'edit' | 'history';

export default function SkillDetailPage() {
  const { skillId = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { can } = useAuthUser();
  const canManage = can(PERMISSIONS.skillsManage);
  const [tab, setTab] = useState<SkillTab>('view');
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
    enabled: tab === 'history',
  });
  const skill = skillQuery.data;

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
      setTab('view');
    },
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

  if (skillQuery.isPending) return <CircularProgress />;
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
    getApiErrorMessage(rollback.error);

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
      {actionError && <Alert severity="error">{actionError}</Alert>}

      <Box sx={skillDetailPanelSx}>
        <Tabs value={tab} onChange={(_event, value: SkillTab) => setTab(value)} sx={tabsSx}>
          <Tab value="view" label={messages.skills.viewTab} />
          {canManage && <Tab value="edit" label={messages.skills.editTab} />}
          <Tab value="history" label={messages.skills.historyTab} />
        </Tabs>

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
            {versionsQuery.isPending && <CircularProgress />}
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
                    </Typography>
                  </Box>
                  <Box>
                    <Button size="small" onClick={() => setViewing(version)}>
                      {messages.skills.view}
                    </Button>
                    <Button size="small" disabled={isActive} onClick={() => setComparing(version)}>
                      {messages.skills.compare}
                    </Button>
                    <Button
                      size="small"
                      startIcon={<History />}
                      disabled={!canManage || isActive || rollback.isPending}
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
