import Autocomplete from '@mui/material/Autocomplete';
import Chip from '@mui/material/Chip';
import TextField from '@mui/material/TextField';
import { messages } from '../config/messages';

export interface StringListFieldProps {
  label: string;
  value: string[];
  onChange: (value: string[]) => void;
  error?: string;
  helperText?: string;
}

const NO_OPTIONS: string[] = [];

export function StringListField({
  label,
  value,
  onChange,
  error,
  helperText,
}: StringListFieldProps) {
  return (
    <Autocomplete
      multiple
      freeSolo
      options={NO_OPTIONS}
      value={value}
      onChange={(_event, next) => onChange(next.map((item) => item.trim()).filter(Boolean))}
      renderTags={(items, getTagProps) =>
        items.map((item, index) => {
          const { key, ...tagProps } = getTagProps({ index });
          return <Chip key={key} size="small" label={item} {...tagProps} />;
        })
      }
      renderInput={(params) => (
        <TextField
          {...params}
          label={label}
          error={Boolean(error)}
          helperText={error ?? helperText ?? messages.common.listHelper}
        />
      )}
    />
  );
}
