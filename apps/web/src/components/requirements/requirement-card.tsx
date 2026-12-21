import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import OpenInNew from '@mui/icons-material/OpenInNew';
import {
  PRIORITY_ACCENTS,
  PRIORITY_LABELS,
  REQUIREMENT_SOURCE_LABELS,
} from '@quality-intelligence/shared/tokens';
import type { Requirement } from '@quality-intelligence/shared/types';
import { messages } from '../../config/messages';
import {
  chipRowSx,
  externalLinkSx,
  requirementCardSx,
  requirementCardWrapperSx,
  requirementPreviewSx,
  requirementTitleSx,
} from './requirement-card-styles';
import { toneChipSx } from '../tone-chip-styles';

export interface RequirementCardProps {
  requirement: Requirement;
  onOpen: () => void;
}

export function RequirementCard({ requirement, onOpen }: RequirementCardProps) {
  const accent = PRIORITY_ACCENTS[requirement.priority];

  return (
    <Box sx={requirementCardWrapperSx}>
      <ButtonBase component="div" onClick={onOpen} sx={requirementCardSx(accent)}>
        <Typography variant="subtitle1" sx={requirementTitleSx(Boolean(requirement.externalUrl))}>
          {requirement.title}
        </Typography>
        {requirement.description && (
          <Typography variant="body2" sx={requirementPreviewSx}>
            {requirement.description}
          </Typography>
        )}
        <Box sx={chipRowSx}>
          <Chip
            size="small"
            label={PRIORITY_LABELS[requirement.priority]}
            sx={toneChipSx(accent)}
          />
          <Chip
            size="small"
            variant="outlined"
            label={
              requirement.externalId
                ? messages.requirements.externalLabel(
                    REQUIREMENT_SOURCE_LABELS[requirement.source],
                    requirement.externalId,
                  )
                : REQUIREMENT_SOURCE_LABELS[requirement.source]
            }
          />
          {requirement.workItemType && (
            <Chip size="small" variant="outlined" label={requirement.workItemType} />
          )}
          {requirement.externalState && (
            <Chip size="small" variant="outlined" label={requirement.externalState} />
          )}
          {(requirement.comments?.length ?? 0) > 0 && (
            <Chip
              size="small"
              variant="outlined"
              label={messages.requirements.commentCount(requirement.comments?.length ?? 0)}
            />
          )}
          {requirement.tags.map((tag) => (
            <Chip key={tag} size="small" label={tag} />
          ))}
        </Box>
      </ButtonBase>
      {requirement.externalUrl && (
        <Tooltip title={messages.requirements.openExternal}>
          <IconButton
            size="small"
            component="a"
            href={requirement.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={messages.requirements.openExternal}
            sx={externalLinkSx}
          >
            <OpenInNew fontSize="small" />
          </IconButton>
        </Tooltip>
      )}
    </Box>
  );
}
