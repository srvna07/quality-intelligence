import { useQuery } from '@tanstack/react-query';
import Autocomplete from '@mui/material/Autocomplete';
import TextField from '@mui/material/TextField';
import type { Requirement } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import { listRequirements, requirementsQueryKey } from '../../lib/requirements-api';
import { useAppSelector } from '../../store';
import { pickerSx } from './test-design-styles';

const ALL_REQUIREMENTS = '';

export interface RequirementPickerProps {
  value: string | null;
  onChange: (requirementId: string | null) => void;
}

export function RequirementPicker({ value, onChange }: RequirementPickerProps) {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const { data: requirements = [], isPending } = useQuery({
    queryKey: [...requirementsQueryKey(projectId), ALL_REQUIREMENTS],
    queryFn: () => listRequirements(ALL_REQUIREMENTS),
  });
  const selected = requirements.find((requirement) => requirement.id === value) ?? null;

  return (
    <Autocomplete<Requirement>
      options={requirements}
      value={selected}
      loading={isPending}
      onChange={(_event, requirement) => onChange(requirement?.id ?? null)}
      getOptionLabel={(requirement) => requirement.title}
      isOptionEqualToValue={(option, current) => option.id === current.id}
      sx={pickerSx}
      size="small"
      renderInput={(params) => (
        <TextField {...params} label={messages.testDesign.requirementLabel} />
      )}
    />
  );
}
