import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Checkbox from '@mui/material/Checkbox';
import FormControlLabel from '@mui/material/FormControlLabel';
import Typography from '@mui/material/Typography';
import {
  PERMISSION_MODULE_LABELS,
  PERMISSION_MODULES,
  type PermissionScope,
} from '@quality-intelligence/shared/tokens';
import type { PermissionEntry } from '@quality-intelligence/shared/types';
import { SearchField } from '../search-field';
import { adminMessages } from '../../config/admin-messages';

const text = adminMessages.matrix;

/** Groups permissions by module, optionally filtered by scope and a search term. */
export function groupPermissions(
  catalogue: PermissionEntry[],
  scope: PermissionScope | null,
  search = '',
) {
  const term = search.trim().toLowerCase();
  return PERMISSION_MODULES.map((module) => ({
    module,
    label: PERMISSION_MODULE_LABELS[module],
    entries: catalogue.filter(
      (entry) =>
        entry.module === module &&
        (!scope || entry.scope === scope) &&
        (!term || entry.label.toLowerCase().includes(term) || entry.key.includes(term)),
    ),
  })).filter((group) => group.entries.length > 0);
}

export interface PermissionPickerProps {
  catalogue: PermissionEntry[];
  scope: PermissionScope;
  value: string[];
  onChange?: (next: string[]) => void;
  /** Permissions the signed-in user does not hold cannot be granted, so they are disabled. */
  grantable?: (key: string) => boolean;
}

/** The permission matrix of one role: grouped by module, searchable, with select all. */
export function PermissionPicker({
  catalogue,
  scope,
  value,
  onChange,
  grantable,
}: PermissionPickerProps) {
  const [search, setSearch] = useState('');
  const groups = useMemo(
    () => groupPermissions(catalogue, scope, search),
    [catalogue, scope, search],
  );
  const total = catalogue.filter((entry) => entry.scope === scope).length;
  const selected = new Set(value);
  const readOnly = !onChange;
  const toggle = (keys: string[], on: boolean) => {
    if (!onChange) return;
    const next = new Set(selected);
    keys.forEach((key) => (on ? next.add(key) : next.delete(key)));
    onChange([...next].sort());
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
        <SearchField value={search} onChange={setSearch} placeholder={text.search} />
        <Typography variant="body2" color="text.secondary">
          {text.selected(value.length, total)}
        </Typography>
      </Box>
      {groups.length === 0 && <Typography color="text.secondary">{text.noMatch}</Typography>}
      <Box sx={{ maxHeight: 420, overflowY: 'auto', pr: 1 }}>
        {groups.map((group) => {
          const keys = group.entries
            .map((entry) => entry.key)
            .filter((key) => !grantable || grantable(key) || selected.has(key));
          const all = keys.length > 0 && keys.every((key) => selected.has(key));
          const some = keys.some((key) => selected.has(key));
          return (
            <Box key={group.module} component="fieldset" sx={{ border: 0, p: 0, m: 0, mb: 1.5 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={all}
                    indeterminate={some && !all}
                    disabled={readOnly || keys.length === 0}
                    onChange={(event) => toggle(keys, event.target.checked)}
                    inputProps={{ 'aria-label': `${text.selectAll}: ${group.label}` }}
                  />
                }
                label={<Typography fontWeight={600}>{group.label}</Typography>}
              />
              <Box
                sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, pl: 4 }}
              >
                {group.entries.map((entry) => (
                  <FormControlLabel
                    key={entry.key}
                    control={
                      <Checkbox
                        size="small"
                        checked={selected.has(entry.key)}
                        disabled={
                          readOnly ||
                          Boolean(grantable && !grantable(entry.key) && !selected.has(entry.key))
                        }
                        onChange={(event) => toggle([entry.key], event.target.checked)}
                      />
                    }
                    label={
                      <Box>
                        <Typography variant="body2">{entry.label}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {entry.key}
                        </Typography>
                      </Box>
                    }
                  />
                ))}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

/** A read-only summary of permissions grouped by module, for reviews and access views. */
export function PermissionSummary({
  catalogue,
  permissions,
}: {
  catalogue: PermissionEntry[];
  permissions: string[];
}) {
  const held = new Set(permissions);
  const groups = groupPermissions(
    catalogue.filter((entry) => held.has(entry.key)),
    null,
  );
  if (groups.length === 0) {
    return <Typography color="text.secondary">{adminMessages.none}</Typography>;
  }
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {groups.map((group) => (
        <Box key={group.module}>
          <Typography variant="subtitle2">{group.label}</Typography>
          <Typography variant="body2" color="text.secondary">
            {group.entries.map((entry) => entry.label).join(' · ')}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}
