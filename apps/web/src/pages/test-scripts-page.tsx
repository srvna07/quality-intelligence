import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Chip from '@mui/material/Chip';
import Skeleton from '@mui/material/Skeleton';
import Typography from '@mui/material/Typography';
import {
  NAV_ACCENTS,
  NAV_LABELS,
  SCRIPT_SOURCE_ACCENTS,
  SCRIPT_SOURCE_LABELS,
  testScriptDetailRoute,
} from '@quality-intelligence/shared/tokens';
import { EmptyStateCard } from '../components/empty-state-card';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { SearchField } from '../components/search-field';
import { toneChipSx } from '../components/tone-chip-styles';
import { messages } from '../config/messages';
import { formatDateTime } from '../lib/format-date';
import { listScripts, scriptsQueryKey } from '../lib/scripts-api';
import { useAppSelector } from '../store';
import { cardGridSx } from './list-page-styles';
import { scriptCardSx, scriptFileNameSx } from './test-scripts-page-styles';

const SKELETON_COUNT = 3;
const SKELETON_HEIGHT = 140;

export default function TestScriptsPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const navigate = useNavigate();
  const {
    data: scripts,
    isPending,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: scriptsQueryKey(projectId),
    queryFn: listScripts,
  });
  const [search, setSearch] = useState('');
  const visibleScripts = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!scripts || !term) return scripts;
    return scripts.filter((script) =>
      [script.testCaseTitle, script.fileName].some((text) => text.toLowerCase().includes(term)),
    );
  }, [scripts, search]);

  return (
    <>
      <PageHeader title={NAV_LABELS.testScripts} subtitle={messages.scripts.subtitle} />
      {scripts && scripts.length > 0 && (
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={messages.scripts.searchPlaceholder}
        />
      )}
      {isError && (
        <LoadErrorAlert
          message={messages.scripts.loadError}
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}
      {isPending && (
        <Box sx={cardGridSx}>
          {Array.from({ length: SKELETON_COUNT }, (_, index) => (
            <Skeleton key={index} variant="rounded" height={SKELETON_HEIGHT} />
          ))}
        </Box>
      )}
      {scripts?.length === 0 && (
        <EmptyStateCard
          title={messages.scripts.emptyTitle}
          message={messages.scripts.empty}
          accent={NAV_ACCENTS.testScripts}
        />
      )}
      {visibleScripts?.length === 0 && scripts && scripts.length > 0 && (
        <Typography color="text.secondary">{messages.scripts.noMatches}</Typography>
      )}
      {visibleScripts && visibleScripts.length > 0 && (
        <Box sx={cardGridSx}>
          {visibleScripts.map((script) => (
            <ButtonBase
              key={script.id}
              component="div"
              onClick={() => navigate(testScriptDetailRoute(script.id))}
              sx={scriptCardSx}
            >
              <Typography variant="subtitle1" component="h2">
                {script.testCaseTitle}
              </Typography>
              <Typography variant="body2" sx={scriptFileNameSx}>
                {script.fileName}
              </Typography>
              <Box>
                <Chip
                  size="small"
                  label={SCRIPT_SOURCE_LABELS[script.currentSource]}
                  sx={toneChipSx(SCRIPT_SOURCE_ACCENTS[script.currentSource])}
                />{' '}
                <Chip
                  size="small"
                  variant="outlined"
                  label={messages.scripts.version(script.currentVersion)}
                />{' '}
                {script.pendingProposals > 0 && (
                  <Chip
                    size="small"
                    color="warning"
                    label={messages.scripts.pendingFixes(script.pendingProposals)}
                  />
                )}
              </Box>
              <Typography variant="caption" color="text.secondary">
                {messages.scripts.updated(formatDateTime(script.updatedAt))}
              </Typography>
            </ButtonBase>
          ))}
        </Box>
      )}
    </>
  );
}
