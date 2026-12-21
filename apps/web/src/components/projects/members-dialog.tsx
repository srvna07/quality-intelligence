import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import PersonRemoveOutlined from '@mui/icons-material/PersonRemoveOutlined';
import { USER_ROLE_LABELS } from '@quality-intelligence/shared/tokens';
import type { Project, ProjectMember } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { qualityMessages } from '../../config/quality-messages';
import {
  addProjectMember,
  listMemberCandidates,
  listProjectMembers,
  projectMembersQueryKey,
  removeProjectMember,
} from '../../lib/projects-api';
import { useAiAction } from '../../lib/use-ai-action';
import { useAuthUser } from '../../store';

const text = qualityMessages.members;
const fullName = (member: ProjectMember) =>
  `${member.firstName} ${member.lastName}`.trim() || member.email;

/** Who can open a project. Admins see every project and need no membership. */
export function MembersDialog({
  project,
  onClose,
}: {
  project: Project | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuthUser();
  const [pick, setPick] = useState<ProjectMember | null>(null);
  const projectId = project?.id ?? '';
  const key = projectMembersQueryKey(projectId);

  const members = useQuery({
    queryKey: key,
    queryFn: () => listProjectMembers(projectId),
    enabled: Boolean(project),
  });
  const candidates = useQuery({
    queryKey: [...key, 'candidates'],
    queryFn: () => listMemberCandidates(projectId),
    enabled: Boolean(project),
  });
  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: key });
  };
  const add = useAiAction((userId: string) => addProjectMember(projectId, userId), {
    success: text.added,
  });
  const remove = useAiAction((userId: string) => removeProjectMember(projectId, userId), {
    success: text.removed,
  });

  return (
    <Dialog open={Boolean(project)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{text.title(project?.name ?? '')}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="body2" color="text.secondary">
          {text.help}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <Autocomplete
            sx={{ flex: 1 }}
            options={candidates.data ?? []}
            value={pick}
            onChange={(_, value) => setPick(value)}
            getOptionLabel={(option) => `${fullName(option)} (${option.email})`}
            isOptionEqualToValue={(option, value) => option.userId === value.userId}
            loading={candidates.isPending}
            renderInput={(params) => <TextField {...params} label={text.addLabel} size="small" />}
          />
          <Button
            variant="contained"
            disabled={!pick || add.isPending}
            onClick={() =>
              pick &&
              add.mutate(pick.userId, {
                onSuccess: async () => {
                  setPick(null);
                  await refresh();
                },
              })
            }
          >
            {text.add}
          </Button>
        </Box>
        {members.isError && <Alert severity="error">{text.loadError}</Alert>}
        {members.data?.length === 0 && <Alert severity="info">{text.none}</Alert>}
        <List dense disablePadding aria-label={text.listLabel}>
          {(members.data ?? []).map((member) => (
            <ListItem
              key={member.userId}
              disableGutters
              secondaryAction={
                <Tooltip title={text.remove}>
                  <span>
                    <IconButton
                      edge="end"
                      aria-label={`${text.remove} ${fullName(member)}`}
                      disabled={remove.isPending || member.userId === user?.id}
                      onClick={() => remove.mutate(member.userId, { onSuccess: refresh })}
                    >
                      <PersonRemoveOutlined />
                    </IconButton>
                  </span>
                </Tooltip>
              }
            >
              <ListItemText
                primary={fullName(member)}
                secondary={`${member.email} · ${USER_ROLE_LABELS[member.role]}${member.active ? '' : ` · ${text.inactive}`}`}
              />
            </ListItem>
          ))}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{messages.common.close}</Button>
      </DialogActions>
    </Dialog>
  );
}
