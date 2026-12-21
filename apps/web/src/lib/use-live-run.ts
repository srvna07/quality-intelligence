import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  LIVE_RUNS_SOCKET_PATH,
  LIVE_SOCKET_RUN_PARAM,
  LIVE_SOCKET_TOKEN_PARAM,
  type RunStatus,
} from '@quality-intelligence/shared/tokens';
import { runEventSchema } from '@quality-intelligence/shared/types';
import type { RunArtifact, RunFailure, RunStep } from '@quality-intelligence/shared/types';
import { env } from '../config/env';
import { getAccessToken } from './authorized-fetch';
import { runQueryKey } from './runs-api';

const HTTP_TO_WS = /^http/;
const FRAME_PREFIX = 'data:image/jpeg;base64,';
const MAX_LOG_LINES = 2000;
const RECONNECT_DELAY_MS = 2000;

export interface LiveRunState {
  connected: boolean;
  status: RunStatus | null;
  frame: string | null;
  logs: string[];
  steps: RunStep[];
  artifacts: RunArtifact[];
  failure: RunFailure | null;
  done: boolean;
}

const initialState: LiveRunState = {
  connected: false,
  status: null,
  frame: null,
  logs: [],
  steps: [],
  artifacts: [],
  failure: null,
  done: false,
};

export function useLiveRun(runId: string, enabled: boolean): LiveRunState {
  const queryClient = useQueryClient();
  const [state, setState] = useState<LiveRunState>(initialState);

  useEffect(() => {
    if (!enabled) return;
    let socket: WebSocket | null = null;
    let finished = false;
    let disposed = false;
    let retry: ReturnType<typeof setTimeout> | null = null;
    setState(initialState);

    const connect = async () => {
      const token = await getAccessToken().catch(() => null);
      if (!token || disposed) return;
      const params = new URLSearchParams({
        [LIVE_SOCKET_TOKEN_PARAM]: token,
        [LIVE_SOCKET_RUN_PARAM]: runId,
      });
      socket = new WebSocket(
        `${env.apiUrl.replace(HTTP_TO_WS, 'ws')}${LIVE_RUNS_SOCKET_PATH}?${params}`,
      );
      socket.onopen = () => setState((current) => ({ ...current, connected: true }));
      socket.onmessage = (message) => {
        const parsed = runEventSchema.safeParse(JSON.parse(String(message.data)));
        if (!parsed.success) return;
        const event = parsed.data;
        setState((current) => {
          switch (event.type) {
            case 'status':
              return { ...current, status: event.status };
            case 'frame':
              return { ...current, frame: `${FRAME_PREFIX}${event.data}` };
            case 'log':
              return { ...current, logs: [...current.logs, event.line].slice(-MAX_LOG_LINES) };
            case 'step':
              return { ...current, steps: [...current.steps, event.step] };
            case 'artifact':
              return { ...current, artifacts: [...current.artifacts, event.artifact] };
            case 'failure':
              return { ...current, failure: current.failure ?? event.failure };
            case 'done':
              finished = true;
              return { ...current, status: event.status, done: true };
          }
        });
        if (event.type === 'done') {
          queryClient.invalidateQueries({ queryKey: runQueryKey(runId) });
          queryClient.invalidateQueries({ queryKey: ['runs'] });
        }
      };
      socket.onclose = () => {
        setState((current) => ({ ...current, connected: false }));
        if (!finished && !disposed) retry = setTimeout(() => void connect(), RECONNECT_DELAY_MS);
      };
    };

    void connect();
    return () => {
      disposed = true;
      if (retry) clearTimeout(retry);
      socket?.close();
    };
  }, [runId, enabled, queryClient]);

  return state;
}
