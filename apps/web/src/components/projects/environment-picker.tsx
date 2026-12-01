import { useEffect, useState } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ButtonBase from '@mui/material/ButtonBase';
import Collapse from '@mui/material/Collapse';
import FormHelperText from '@mui/material/FormHelperText';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import CheckCircle from '@mui/icons-material/CheckCircle';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import {
  ENVIRONMENT_ACCENTS,
  ENVIRONMENT_LABELS,
  ENVIRONMENT_NAMES,
  buildEnvironmentUrl,
  type EnvironmentName,
} from '@quality-intelligence/shared/tokens';
import { normalizeDomain } from '@quality-intelligence/shared/types';
import type { ProjectCreateInput } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import {
  credentialsRowSx,
  detailHeaderSx,
  detailLabelSx,
  environmentDetailSx,
  environmentTileSx,
  pickerSectionSx,
  pickerTitleSx,
  tileCheckSx,
  tileCodeSx,
  tileGridSx,
  tileLabelSx,
  urlFieldSx,
} from './environment-picker-styles';

export interface EnvironmentPickerProps {
  domain: string;
}

export function EnvironmentPicker({ domain }: EnvironmentPickerProps) {
  const {
    control,
    register,
    setValue,
    getFieldState,
    formState: { errors },
  } = useFormContext<ProjectCreateInput>();
  const { fields, insert, remove } = useFieldArray({ control, name: 'environments' });
  const [openCredentials, setOpenCredentials] = useState<EnvironmentName[]>([]);
  const selected = fields.map((field) => field.name);
  const urlDomain = normalizeDomain(domain) || messages.projects.domainFallback;

  useEffect(() => {
    fields.forEach((field, index) => {
      if (!getFieldState(`environments.${index}.baseUrl`).isDirty) {
        setValue(`environments.${index}.baseUrl`, buildEnvironmentUrl(field.name, urlDomain));
      }
    });
  }, [urlDomain, fields, getFieldState, setValue]);

  const toggle = (name: EnvironmentName) => {
    const index = selected.indexOf(name);
    if (index >= 0) {
      remove(index);
      return;
    }
    const position = ENVIRONMENT_NAMES.filter(
      (option) =>
        selected.includes(option) &&
        ENVIRONMENT_NAMES.indexOf(option) < ENVIRONMENT_NAMES.indexOf(name),
    ).length;
    insert(position, {
      name,
      baseUrl: buildEnvironmentUrl(name, urlDomain),
      testUsername: '',
      testPassword: '',
    });
  };

  const toggleCredentials = (name: EnvironmentName) =>
    setOpenCredentials((current) =>
      current.includes(name) ? current.filter((item) => item !== name) : [...current, name],
    );

  return (
    <Box sx={pickerSectionSx}>
      <Box>
        <Typography variant="subtitle2" sx={pickerTitleSx}>
          {messages.projects.environmentsTitle}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {messages.projects.environmentsHint}
        </Typography>
      </Box>

      <Box sx={tileGridSx}>
        {ENVIRONMENT_NAMES.map((name) => {
          const isSelected = selected.includes(name);
          return (
            <ButtonBase
              key={name}
              onClick={() => toggle(name)}
              aria-pressed={isSelected}
              sx={environmentTileSx(ENVIRONMENT_ACCENTS[name], isSelected)}
            >
              {isSelected && <CheckCircle fontSize="small" sx={tileCheckSx} />}
              <Typography variant="caption" sx={tileCodeSx}>
                {name}
              </Typography>
              <Typography variant="body2" sx={tileLabelSx}>
                {ENVIRONMENT_LABELS[name]}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
      {errors.environments?.root?.message && (
        <FormHelperText error>{errors.environments.root.message}</FormHelperText>
      )}
      {errors.environments?.message && (
        <FormHelperText error>{errors.environments.message}</FormHelperText>
      )}

      {fields.map((field, index) => {
        const accent = ENVIRONMENT_ACCENTS[field.name];
        const fieldErrors = errors.environments?.[index];
        const showCredentials = openCredentials.includes(field.name);
        return (
          <Box key={field.id} sx={environmentDetailSx(accent)}>
            <Box sx={detailHeaderSx}>
              <Typography variant="body2" sx={detailLabelSx(accent)}>
                {ENVIRONMENT_LABELS[field.name]}
              </Typography>
              <Button
                size="small"
                startIcon={<KeyOutlined />}
                onClick={() => toggleCredentials(field.name)}
              >
                {messages.projects.testCredentials}
              </Button>
            </Box>
            <TextField
              {...register(`environments.${index}.baseUrl`)}
              size="small"
              label={messages.projects.baseUrlLabel}
              error={Boolean(fieldErrors?.baseUrl)}
              helperText={fieldErrors?.baseUrl?.message}
              sx={urlFieldSx}
              slotProps={{
                inputLabel: { shrink: true },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <LinkOutlined fontSize="small" />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <Collapse in={showCredentials} unmountOnExit>
              <Box sx={credentialsRowSx}>
                <TextField
                  {...register(`environments.${index}.testUsername`)}
                  size="small"
                  label={messages.projects.testUsernameLabel}
                  autoComplete="off"
                  sx={urlFieldSx}
                  error={Boolean(fieldErrors?.testUsername)}
                  helperText={fieldErrors?.testUsername?.message}
                />
                <TextField
                  {...register(`environments.${index}.testPassword`)}
                  size="small"
                  type="password"
                  label={messages.projects.testPasswordLabel}
                  autoComplete="new-password"
                  sx={urlFieldSx}
                  error={Boolean(fieldErrors?.testPassword)}
                  helperText={fieldErrors?.testPassword?.message}
                />
              </Box>
            </Collapse>
          </Box>
        );
      })}
    </Box>
  );
}
