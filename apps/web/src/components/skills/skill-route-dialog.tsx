import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  SKILL_AGENT_LABELS,
  SKILL_DOMAIN_LABELS,
  SKILL_STAGE_LABELS,
  SKILL_STAGES,
  SKILL_TOOL_STATUS_LABELS,
  type SkillStage,
} from '@quality-intelligence/shared/tokens';
import { formDialogPaperSx } from '../form-dialog-styles';
import { Panel } from '../ui/panel';
import { ToneChip } from '../ui/tone-chip';
import { messages } from '../../config/messages';
import { skillsMessages } from '../../config/skills-messages';
import { getApiErrorMessage } from '../../lib/form-errors';
import { previewSkillRouting } from '../../lib/skills-api';

const text = skillsMessages.route;

export interface SkillRouteDialogProps {
  open: boolean;
  onClose: () => void;
}

/** Shows which knowledge skills an AI step would load for a given input, and why. */
export function SkillRouteDialog({ open, onClose }: SkillRouteDialogProps) {
  const [stage, setStage] = useState<SkillStage>('test-case-generation');
  const [input, setInput] = useState('');
  const route = useMutation({ mutationFn: () => previewSkillRouting({ stage, text: input }) });
  const result = route.data;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      slotProps={{ paper: { sx: formDialogPaperSx } }}
    >
      <DialogTitle>{text.title}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            {text.intro}
          </Typography>
          <TextField
            select
            label={text.stage}
            value={stage}
            onChange={(event) => setStage(event.target.value as SkillStage)}
          >
            {SKILL_STAGES.map((value) => (
              <MenuItem key={value} value={value}>
                {SKILL_STAGE_LABELS[value]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label={text.text}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            multiline
            minRows={4}
          />
          {route.error && <Alert severity="error">{getApiErrorMessage(route.error)}</Alert>}
          {result && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }} aria-live="polite">
              <Typography variant="subtitle2">
                {text.agent(SKILL_AGENT_LABELS[result.agent])} ·{' '}
                {text.considered(result.considered, result.promptChars)}
              </Typography>
              {result.selected.length === 0 && <Alert severity="info">{text.none}</Alert>}
              {result.selected.map((skill) => (
                <Panel
                  key={skill.id}
                  title={skill.name}
                  subtitle={skill.domain ? SKILL_DOMAIN_LABELS[skill.domain] : undefined}
                  actions={<ToneChip label={text.score(skill.score)} accent="lavender" />}
                >
                  {skill.requiredBy && (
                    <Typography variant="body2">{text.requiredBy(skill.requiredBy)}</Typography>
                  )}
                  {skill.reasons.map((reason) => (
                    <Typography key={reason} variant="body2" color="text.secondary">
                      {reason}
                    </Typography>
                  ))}
                  <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                    {skill.tools.map((tool) => (
                      <ToneChip
                        key={tool.id}
                        label={`${tool.name}: ${SKILL_TOOL_STATUS_LABELS[tool.status]}`}
                        accent={tool.status === 'available' ? 'mint' : 'lemon'}
                      />
                    ))}
                  </Box>
                </Panel>
              ))}
            </Box>
          )}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{messages.common.close}</Button>
        <Button
          variant="contained"
          onClick={() => route.mutate()}
          disabled={input.trim().length === 0 || route.isPending}
        >
          {text.run}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
