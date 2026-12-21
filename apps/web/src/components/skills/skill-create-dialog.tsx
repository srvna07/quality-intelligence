import { useEffect, useState, type ChangeEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import UploadFile from '@mui/icons-material/UploadFile';
import type { SkillScope } from '@quality-intelligence/shared/tokens';
import type { SkillDetail } from '@quality-intelligence/shared/types';
import { CodeEditor } from '../code-editor';
import { FormDialog } from '../form-dialog';
import { skillsMessages } from '../../config/skills-messages';
import { getApiErrorMessage } from '../../lib/form-errors';
import { createSkill } from '../../lib/skills-api';

const text = skillsMessages.create;
const MAX_IMPORT_BYTES = 100_000;

export interface SkillCreateDialogProps {
  open: boolean;
  mode: 'create' | 'import';
  isAdmin: boolean;
  onClose: () => void;
  onCreated: (skill: SkillDetail) => void;
}

/** Writes a new knowledge skill, or imports a SKILL.md file for an admin to review. */
export function SkillCreateDialog({
  open,
  mode,
  isAdmin,
  onClose,
  onCreated,
}: SkillCreateDialogProps) {
  const isImport = mode === 'import';
  const [content, setContent] = useState('');
  const [scope, setScope] = useState<SkillScope>('project');

  useEffect(() => {
    if (open) {
      setContent(isImport ? '' : text.template);
      setScope('project');
    }
  }, [open, isImport]);

  const create = useMutation({
    mutationFn: () => createSkill({ content, scope }, isImport),
    onSuccess: (skill) => {
      onCreated(skill);
      onClose();
    },
  });

  const readFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || file.size > MAX_IMPORT_BYTES) return;
    setContent(await file.text());
  };

  return (
    <FormDialog
      open={open}
      title={isImport ? text.importTitle : text.title}
      isPending={create.isPending}
      errorMessage={getApiErrorMessage(create.error)}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault();
        create.mutate();
      }}
      submitLabel={isImport ? text.importSave : text.save}
      submitDisabled={content.trim().length === 0}
      maxWidth="md"
    >
      {isImport && <Alert severity="info">{text.importHint}</Alert>}
      {isImport && (
        <Button component="label" variant="outlined" startIcon={<UploadFile />}>
          {text.chooseFile}
          <input hidden type="file" accept=".md,text/markdown,text/plain" onChange={readFile} />
        </Button>
      )}
      <Typography variant="subtitle2">{text.scope}</Typography>
      <RadioGroup
        row
        value={scope}
        onChange={(event) => setScope(event.target.value as SkillScope)}
        aria-label={text.scope}
      >
        <FormControlLabel value="project" control={<Radio />} label={text.scopeProject} />
        <FormControlLabel value="shared" control={<Radio />} label={text.scopeShared} />
      </RadioGroup>
      {scope === 'shared' && !isAdmin && !isImport && (
        <Alert severity="warning">{text.sharedReview}</Alert>
      )}
      <CodeEditor
        value={content}
        language="markdown"
        onChange={setContent}
        ariaLabel={text.editorLabel}
        minHeight={320}
      />
    </FormDialog>
  );
}
