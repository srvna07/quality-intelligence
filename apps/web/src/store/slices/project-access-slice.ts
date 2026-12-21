import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { ProjectAccess } from '@quality-intelligence/shared/types';

/** The signed-in user's role and permissions in the selected project, from the API. */
export interface ProjectAccessState {
  access: ProjectAccess | null;
}

const initialState: ProjectAccessState = { access: null };

const projectAccessSlice = createSlice({
  name: 'projectAccess',
  initialState,
  reducers: {
    setProjectAccess(state, action: PayloadAction<ProjectAccess | null>) {
      state.access = action.payload;
    },
  },
});

export const { setProjectAccess } = projectAccessSlice.actions;
export default projectAccessSlice.reducer;
