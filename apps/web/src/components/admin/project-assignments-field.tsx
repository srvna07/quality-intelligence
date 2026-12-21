import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import type { Project, ProjectAssignment, Role } from '@quality-intelligence/shared/types';
import { adminMessages } from '../../config/admin-messages';

const text = adminMessages.employees;

export interface ProjectAssignmentsFieldProps {
  projects: Project[];
  roles: Role[];
  value: ProjectAssignment[];
  onChange: (next: ProjectAssignment[]) => void;
  helperText?: string;
}

/** Rows of project and project role, used when adding, inviting or assigning employees. */
export function ProjectAssignmentsField({
  projects,
  roles,
  value,
  onChange,
  helperText,
}: ProjectAssignmentsFieldProps) {
  const projectRoles = roles.filter((role) => role.scope === 'project' && role.isActive);
  const defaultRole = projectRoles.find((role) => role.key === 'qa-engineer') ?? projectRoles[0];
  const unused = projects.filter((project) => !value.some((item) => item.projectId === project.id));
  const update = (index: number, patch: Partial<ProjectAssignment>) =>
    onChange(value.map((item, at) => (at === index ? { ...item, ...patch } : item)));

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Typography variant="subtitle2">{adminMessages.projects.tableLabel}</Typography>
      {helperText && (
        <Typography variant="body2" color="text.secondary">
          {helperText}
        </Typography>
      )}
      {value.map((item, index) => (
        <Box key={item.projectId} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
          <TextField
            select
            size="small"
            label={text.project}
            value={item.projectId}
            onChange={(event) => update(index, { projectId: event.target.value })}
            sx={{ flex: 2 }}
          >
            {projects
              .filter((project) => project.id === item.projectId || unused.includes(project))
              .map((project) => (
                <MenuItem key={project.id} value={project.id}>
                  {project.key ? `${project.key} · ${project.name}` : project.name}
                </MenuItem>
              ))}
          </TextField>
          <TextField
            select
            size="small"
            label={text.projectRole}
            value={item.roleId}
            onChange={(event) => update(index, { roleId: event.target.value })}
            sx={{ flex: 1 }}
          >
            {projectRoles.map((role) => (
              <MenuItem key={role.id} value={role.id}>
                {role.name}
              </MenuItem>
            ))}
          </TextField>
          <IconButton
            aria-label={text.removeFromProject}
            onClick={() => onChange(value.filter((_item, at) => at !== index))}
          >
            <DeleteOutline />
          </IconButton>
        </Box>
      ))}
      {unused.length > 0 && defaultRole && (
        <Box>
          <Button
            size="small"
            startIcon={<AddOutlined />}
            onClick={() =>
              onChange([...value, { projectId: unused[0].id, roleId: defaultRole.id }])
            }
          >
            {text.addRow}
          </Button>
        </Box>
      )}
    </Box>
  );
}
