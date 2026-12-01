import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Add from '@mui/icons-material/Add';
import CloudDownloadOutlined from '@mui/icons-material/CloudDownloadOutlined';
import { NAV_ACCENTS, NAV_LABELS } from '@quality-intelligence/shared/tokens';
import type { Requirement } from '@quality-intelligence/shared/types';
import { EmptyStateCard } from '../components/empty-state-card';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { SearchField } from '../components/search-field';
import { AzureImportDialog } from '../components/requirements/azure-import-dialog';
import { RequirementCard } from '../components/requirements/requirement-card';
import { RequirementFormDialog } from '../components/requirements/requirement-form-dialog';
import { messages } from '../config/messages';
import { listRequirements, requirementsQueryKey } from '../lib/requirements-api';
import { useDebouncedValue } from '../lib/use-debounced-value';
import { useAppSelector } from '../store';
import { cardGridSx } from './list-page-styles';

interface EditorState {
  requirement: Requirement | null;
}

export default function RequirementsPage() {
  const projectId = useAppSelector((state) => state.projectContext.projectId);
  const [search, setSearch] = useState('');
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const debouncedSearch = useDebouncedValue(search.trim());

  const {
    data: requirements,
    isPending,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: [...requirementsQueryKey(projectId), debouncedSearch],
    queryFn: () => listRequirements(debouncedSearch),
  });

  const isEmpty = requirements?.length === 0 && !debouncedSearch;

  return (
    <>
      <PageHeader
        title={NAV_LABELS.requirements}
        subtitle={messages.requirements.subtitle}
        actions={
          <>
            <Button
              variant="outlined"
              startIcon={<CloudDownloadOutlined />}
              onClick={() => setIsImportOpen(true)}
            >
              {messages.requirements.importAzure}
            </Button>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => setEditor({ requirement: null })}
            >
              {messages.requirements.add}
            </Button>
          </>
        }
      />

      {!isEmpty && (
        <SearchField
          value={search}
          onChange={setSearch}
          placeholder={messages.requirements.searchPlaceholder}
        />
      )}

      {isPending && <CircularProgress />}
      {isError && (
        <LoadErrorAlert
          message={messages.requirements.loadError}
          onRetry={refetch}
          isRetrying={isFetching}
        />
      )}
      {isEmpty && (
        <EmptyStateCard
          title={messages.requirements.emptyTitle}
          message={messages.placeholders.requirements}
          accent={NAV_ACCENTS.requirements}
        />
      )}
      {requirements && requirements.length > 0 && (
        <Box sx={cardGridSx}>
          {requirements.map((requirement) => (
            <RequirementCard
              key={requirement.id}
              requirement={requirement}
              onOpen={() => setEditor({ requirement })}
            />
          ))}
        </Box>
      )}
      {requirements?.length === 0 && debouncedSearch && (
        <Alert severity="info">{messages.requirements.noMatches}</Alert>
      )}

      <RequirementFormDialog
        open={editor !== null}
        requirement={editor?.requirement ?? null}
        onClose={() => setEditor(null)}
      />
      <AzureImportDialog open={isImportOpen} onClose={() => setIsImportOpen(false)} />
    </>
  );
}
