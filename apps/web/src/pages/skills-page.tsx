import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Typography from '@mui/material/Typography';
import {
  NAV_LABELS,
  PASTEL_KEYS,
  SKILL_KIND_LABELS,
  skillDetailRoute,
} from '@quality-intelligence/shared/tokens';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { toneChipSx } from '../components/tone-chip-styles';
import { messages } from '../config/messages';
import { listSkills, skillsQueryKey } from '../lib/skills-api';
import { cardGridSx } from './list-page-styles';
import { skillCardSx, skillChipsSx, skillNameSx } from './skills-page-styles';

export default function SkillsPage() {
  const navigate = useNavigate();
  const {
    data: skills,
    isPending,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: skillsQueryKey,
    queryFn: listSkills,
  });

  return (
    <>
      <PageHeader title={NAV_LABELS.skills} subtitle={messages.skills.subtitle} />
      {isPending && <CircularProgress />}
      {isError && (
        <LoadErrorAlert
          message={messages.skills.loadError}
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}
      {skills && (
        <Box sx={cardGridSx}>
          {skills.map((skill, index) => {
            const accent = PASTEL_KEYS[index % PASTEL_KEYS.length];
            return (
              <ButtonBase
                key={skill.id}
                component="div"
                onClick={() => navigate(skillDetailRoute(skill.id))}
                sx={skillCardSx(accent, skill.isActive)}
              >
                <Typography variant="subtitle1" sx={skillNameSx}>
                  {skill.name}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {skill.description}
                </Typography>
                <Box sx={skillChipsSx}>
                  <Chip
                    size="small"
                    label={SKILL_KIND_LABELS[skill.kind]}
                    sx={toneChipSx(accent)}
                  />
                  <Chip
                    size="small"
                    variant="outlined"
                    label={messages.skills.versionLabel(skill.activeVersion, skill.latestVersion)}
                  />
                  <Chip
                    size="small"
                    color={skill.isActive ? 'success' : 'default'}
                    label={skill.isActive ? messages.skills.active : messages.skills.inactive}
                  />
                </Box>
              </ButtonBase>
            );
          })}
        </Box>
      )}
    </>
  );
}
