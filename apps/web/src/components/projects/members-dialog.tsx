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
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import PersonRemoveOutlined from '@mui/icons-material/PersonRemoveOutlined';
import {
  PERMISSION_CATALOG,
  PERMISSION_MODULE_LABELS,
  PERMISSION_MODULES,
  isPermissionKey,
} from '@quality-intelligence/shared/tokens';
import type {
  Project,
  ProjectCandidate,
  ProjectMember,
  Role,
} from '@quality-intelligence/shared/types';
import { adminMessages } from '../../config/admin-messages';
import { messages } from '../../config/messages';
import { qualityMessages } from '../../config/quality-messages';
import {
  addProjectMembers,
  changeProjectMemberRole,
  listMemberCandidates,
  listProjectMembers,
  listProjectRoles,
  projectMembersQueryKey,
  projectRolesQueryKey,
  removeProjectMember,
} from '../../lib/projects-api';
import { rbacKeys } from '../../lib/rbac-api';
import { useAiAction } from '../../lib/use-ai-action';
import { useAuthUser } from '../../store';

const text = qualityMessages.members;
const fullName = (person: { firstName: string; lastName: string; email: string }) =>
  `${person.firstName} ${person.lastName}`.trim() || person.email;

/** The permissions of a role grouped by module, so the choice of role can be reviewed. */
function RoleReview({ role }: { role: Role | undefined }) {
  if (!role) return null;
  const keys = role.permissions.filter(isPermissionKey);
  return (
    <Box sx={{ p: 1.5, borderRadius: 2, border: 1, borderColor: 'divider' }}>
      <Typography variant="subtitle2" gutterBottom>
        {adminMessages.projects.reviewTitle}: {role.name}
      </Typography>
      {role.description && (
        <Typography variant="body2" color="text.secondary" gutterBottom>
          {role.description}
        </Typography>
      )}
      {PERMISSION_MODULES.map((module) => {
        const labels = keys
          .filter((key) => PERMISSION_CATALOG[key].module === module)
          .map((key) => PERMISSION_CATALOG[key].label);
        if (!labels.length) return null;
        return (
          <Typography key={module} variant="body2">
            <strong>{PERMISSION_MODULE_LABELS[module]}:</strong> {labels.join(' · ')}
          </Typography>
        );
      })}
    </Box>
  );
}

/**
 * Who can open a project and what they can do in it. People are added from the organisation's
 * employees with a project role; the server refuses roles beyond your own permissions.
 */
export function MembersDialog({
  project,
  onClose,
}: {
  project: Project | null;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { user } = useAuthUser();
  const projectId = project?.id ?? '';
  const key = projectMembersQueryKey(projectId);
  const [picked, setPicked] = useState<ProjectCandidate[]>([]);
  const [roleId, setRoleId] = useState('');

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
  const roles = useQuery({
    queryKey: projectRolesQueryKey(projectId),
    queryFn: () => listProjectRoles(projectId),
    enabled: Boolean(project),
  });
  const defaultRole = roles.data?.find((role) => role.key === 'qa-engineer') ?? roles.data?.[0];
  const chosenRoleId = roleId || defaultRole?.id || '';
  const chosenRole = roles.data?.find((role) => role.id === chosenRoleId);

  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: key }),
      queryClient.invalidateQueries({ queryKey: rbacKeys.all }),
    ]);
  };
  const add = useAiAction(
    () =>
      addProjectMembers(
        projectId,
        picked.map((person) => person.userId),
        chosenRoleId,
      ),
    { success: text.added },
  );
  const change = useAiAction(
    (input: { userId: string; roleId: string }) =>
      changeProjectMemberRole(projectId, input.userId, input.roleId),
    { success: adminMessages.saved },
  );
  const remove = useAiAction((userId: string) => removeProjectMember(projectId, userId), {
    success: text.removed,
  });

  return (
    <Dialog open={Boolean(project)} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{text.title(project?.name ?? '')}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Typography variant="body2" color="text.secondary">
          {text.help}
        </Typography>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <Autocomplete
            multiple
            sx={{ flex: 2, minWidth: 260 }}
            options={candidates.data ?? []}
            value={picked}
            onChange={(_, value) => setPicked(value)}
            getOptionLabel={(option) => `${fullName(option)} (${option.email})`}
            isOptionEqualToValue={(option, value) => option.userId === value.userId}
            loading={candidates.isPending}
            noOptionsText={adminMessages.projects.noCandidates}
            renderInput={(params) => <TextField {...params} label={text.addLabel} size="small" />}
          />
          <TextField
            select
            size="small"
            label={adminMessages.projects.role}
            value={chosenRoleId}
            onChange={(event) => setRoleId(event.target.value)}
            sx={{ flex: 1, minWidth: 180 }}
          >
            {(roles.data ?? []).map((role) => (
              <MenuItem key={role.id} value={role.id}>
                {role.name}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="contained"
            disabled={picked.length === 0 || !chosenRoleId || add.isPending}
            onClick={() =>
              add.mutate(undefined, {
                onSuccess: async () => {
                  setPicked([]);
                  await refresh();
                },
              })
            }
          >
            {text.add}
          </Button>
        </Box>
        {picked.length > 0 && <RoleReview role={chosenRole} />}
        <Divider />
        {members.isError && <Alert severity="error">{text.loadError}</Alert>}
        {members.data?.length === 0 && <Alert severity="info">{text.none}</Alert>}
        <List dense disablePadding aria-label={text.listLabel}>
          {(members.data ?? []).map((member: ProjectMember) => {
            const isSelf = member.userId === user?.id;
            return (
              <ListItem
                key={member.userId}
                disableGutters
                secondaryAction={
                  <Tooltip title={text.remove}>
                    <span>
                      <IconButton
                        edge="end"
                        aria-label={`${text.remove} ${fullName(member)}`}
                        disabled={remove.isPending || isSelf}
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
                  secondary={`${member.email}${member.active ? '' : ` · ${text.inactive}`}`}
                  sx={{ flex: 2 }}
                />
                <TextField
                  select
                  size="small"
                  value={member.role.id}
                  disabled={isSelf || change.isPending || !roles.data}
                  onChange={(event) =>
                    change.mutate(
                      { userId: member.userId, roleId: event.target.value },
                      { onSuccess: refresh },
                    )
                  }
                  slotProps={{
                    htmlInput: {
                      'aria-label': `${adminMessages.projects.role} ${fullName(member)}`,
                    },
                  }}
                  sx={{ minWidth: 180, mr: 6 }}
                >
                  {(roles.data ?? [member.role as Role]).map((role) => (
                    <MenuItem key={role.id} value={role.id}>
                      {role.name}
                    </MenuItem>
                  ))}
                  {roles.data && !roles.data.some((role) => role.id === member.role.id) && (
                    <MenuItem value={member.role.id}>{member.role.name}</MenuItem>
                  )}
                </TextField>
              </ListItem>
            );
          })}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{messages.common.close}</Button>
      </DialogActions>
    </Dialog>
  );
}
