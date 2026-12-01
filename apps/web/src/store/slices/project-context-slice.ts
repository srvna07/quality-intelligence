import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import { PROJECT_CONTEXT_STORAGE_KEY } from '@quality-intelligence/shared/tokens';
import { projectContextSchema } from '@quality-intelligence/shared/types';
import type { ProjectContextSelection } from '@quality-intelligence/shared/types';
import { loadStored } from '../../lib/browser-storage';

const emptySelection: ProjectContextSelection = { projectId: null, environmentId: null };

const projectContextSlice = createSlice({
  name: 'projectContext',
  initialState: loadStored(PROJECT_CONTEXT_STORAGE_KEY, projectContextSchema, emptySelection),
  reducers: {
    selectProjectContext(
      _state,
      action: PayloadAction<{ projectId: string; environmentId: string }>,
    ) {
      return action.payload;
    },
    clearProjectContext() {
      return emptySelection;
    },
  },
});

export const { selectProjectContext, clearProjectContext } = projectContextSlice.actions;
export default projectContextSlice.reducer;
