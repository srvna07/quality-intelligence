import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';
import type { UserProfile } from '@quality-intelligence/shared/types';

export interface AuthState {
  token: string | null;
  user: UserProfile | null;
  isRestoring: boolean;
}

const initialState: AuthState = {
  token: null,
  user: null,
  isRestoring: true,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuth(state, action: PayloadAction<{ token: string; user: UserProfile }>) {
      state.token = action.payload.token;
      state.user = action.payload.user;
      state.isRestoring = false;
    },
    clearAuth(state) {
      state.token = null;
      state.user = null;
      state.isRestoring = false;
    },
  },
});

export const { setAuth, clearAuth } = authSlice.actions;
export default authSlice.reducer;
