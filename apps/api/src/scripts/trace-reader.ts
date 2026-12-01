import { readFile } from 'fs/promises';
import { strFromU8, unzipSync } from 'fflate';
import { TRACE_ACTION_LIMIT, TRACE_FILE_SUFFIX } from './scripts.constants';

interface TraceEvent {
  type?: string;
  callId?: string;
  apiName?: string;
  class?: string;
  method?: string;
  params?: Record<string, unknown>;
  error?: { message?: string } | string;
}

export interface TraceAction {
  action: string;
  error: string | null;
}

const actionName = (event: TraceEvent) =>
  event.apiName ?? [event.class, event.method].filter(Boolean).join('.');

const describeParams = (params: Record<string, unknown> | undefined) => {
  if (!params) return '';
  const selector = typeof params.selector === 'string' ? params.selector : null;
  const url = typeof params.url === 'string' ? params.url : null;
  return selector ?? url ?? '';
};

const errorText = (error: TraceEvent['error']) =>
  typeof error === 'string' ? error : (error?.message ?? null);

export async function readTraceActions(tracePath: string): Promise<TraceAction[]> {
  const archive = unzipSync(new Uint8Array(await readFile(tracePath)));
  const actions = new Map<string, TraceAction>();

  for (const [name, data] of Object.entries(archive)) {
    if (!name.endsWith(TRACE_FILE_SUFFIX)) continue;
    for (const line of strFromU8(data).split('\n')) {
      if (!line.trim()) continue;
      let event: TraceEvent;
      try {
        event = JSON.parse(line) as TraceEvent;
      } catch {
        continue;
      }
      if (!event.callId) continue;
      if (event.type === 'before') {
        const target = describeParams(event.params);
        actions.set(event.callId, {
          action: target ? `${actionName(event)} ${target}` : actionName(event),
          error: null,
        });
      }
      if (event.type === 'after') {
        const existing = actions.get(event.callId);
        if (existing) existing.error = errorText(event.error);
      }
    }
  }
  return [...actions.values()].slice(-TRACE_ACTION_LIMIT);
}
