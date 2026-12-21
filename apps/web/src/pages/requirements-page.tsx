import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import HubOutlined from '@mui/icons-material/HubOutlined';
import { Link as RouterLink } from 'react-router-dom';
import Add from '@mui/icons-material/Add';
import CloudDownloadOutlined from '@mui/icons-material/CloudDownloadOutlined';
import {
  INTEGRATIONS_ROUTE,
  NAV_ACCENTS,
  NAV_LABELS,
  REQUIREMENT_SOURCES,
  REQUIREMENT_SOURCE_LABELS,
  type RequirementSource,
} from '@quality-intelligence/shared/tokens';
import type { Requirement } from '@quality-intelligence/shared/types';
import { EmptyStateCard } from '../components/empty-state-card';
import { LoadErrorAlert } from '../components/load-error-alert';
import { PageHeader } from '../components/page-header';
import { SearchField } from '../components/search-field';
import { AzureImportDialog } from '../components/requirements/azure-import-dialog';
import { RequirementCard } from '../components/requirements/requirement-card';
import { RequirementFormDialog } from '../components/requirements/requirement-form-dialog';
import { QiLoader } from '../components/qi-loader';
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
  const [source, setSource] = useState<RequirementSource | ''>('');
  const debouncedSearch = useDebouncedValue(search.trim());

  const {
    data: requirements,
    isPending,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: [...requirementsQueryKey(projectId), debouncedSearch, source],
    queryFn: () => listRequirements(debouncedSearch, source || undefined),
  });

  const isEmpty = requirements?.length === 0 && !debouncedSearch && !source;

  return (
    <>
      <PageHeader
        title={NAV_LABELS.requirements}
        subtitle={messages.requirements.subtitle}
        actions={
          <>
            <Button component={RouterLink} to={INTEGRATIONS_ROUTE} startIcon={<HubOutlined />}>
              {messages.requirements.manageIntegrations}
            </Button>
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
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <Box sx={{ flex: 1, minWidth: 240 }}>
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder={messages.requirements.searchPlaceholder}
            />
          </Box>
          <TextField
            select
            size="small"
            label={messages.requirements.sourceFilter}
            value={source}
            onChange={(event) => setSource(event.target.value as RequirementSource | '')}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">{messages.requirements.allSources}</MenuItem>
            {REQUIREMENT_SOURCES.map((value) => (
              <MenuItem key={value} value={value}>
                {REQUIREMENT_SOURCE_LABELS[value]}
              </MenuItem>
            ))}
          </TextField>
        </Box>
      )}

      {isPending && <QiLoader />}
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
      {requirements?.length === 0 && (debouncedSearch || source) && (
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
