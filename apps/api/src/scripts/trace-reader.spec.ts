import { mkdtempSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { strToU8, zipSync } from 'fflate';
import { readTraceActions } from './trace-reader';

const traceLines = [
  { type: 'before', callId: 'c1', class: 'Frame', method: 'goto', params: { url: '/login' } },
  { type: 'after', callId: 'c1' },
  {
    type: 'before',
    callId: 'c2',
    class: 'Frame',
    method: 'click',
    params: { selector: 'role=button' },
  },
  { type: 'after', callId: 'c2', error: { message: 'Timeout 5000ms exceeded' } },
  { type: 'screencast-frame' },
]
  .map((line) => JSON.stringify(line))
  .concat('not json')
  .join('\n');

describe('readTraceActions', () => {
  it('lists actions with their errors from a Playwright trace', async () => {
    const path = join(mkdtempSync(join(tmpdir(), 'qi-trace-')), 'trace.zip');
    writeFileSync(
      path,
      zipSync({ 'trace.trace': strToU8(traceLines), 'resources/x.png': new Uint8Array() }),
    );
    await expect(readTraceActions(path)).resolves.toEqual([
      { action: 'Frame.goto /login', error: null },
      { action: 'Frame.click role=button', error: 'Timeout 5000ms exceeded' },
    ]);
  });
});
