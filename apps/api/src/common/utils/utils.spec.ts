import { ConflictException } from '@nestjs/common';
import { htmlToText } from './html-text.util';
import { InFlightLock } from './in-flight-lock';
import { toSlug } from './slug.util';
import { errorSummary } from './error-summary.util';

describe('htmlToText', () => {
  it('turns Azure DevOps HTML into readable lines', () => {
    expect(
      htmlToText('<div>Hello&nbsp;<b>world</b></div><ul><li>One</li><li>Two &amp; three</li></ul>'),
    ).toBe('Hello world\n- One\n- Two & three');
    expect(htmlToText(null)).toBe('');
  });
});

describe('toSlug', () => {
  it('builds lowercase hyphenated slugs', () => {
    expect(toSlug('  Signatech Portal: QA!! ')).toBe('signatech-portal-qa');
    expect(toSlug('***')).toBe('');
  });
});

describe('errorSummary', () => {
  it('never includes the error message', () => {
    const error = Object.assign(new Error('password=hunter2'), { code: 'E42' });
    expect(errorSummary(error)).toBe('Error (E42)');
    expect(errorSummary('text')).toBe('unknown error');
  });
});

describe('InFlightLock', () => {
  it('rejects concurrent work on the same key and releases afterwards', async () => {
    const lock = new InFlightLock('busy');
    let release: () => void = () => undefined;
    const first = lock.run('a', () => new Promise<void>((resolve) => (release = resolve)));
    await expect(lock.run('a', async () => undefined)).rejects.toBeInstanceOf(ConflictException);
    await expect(lock.run('b', async () => 'other')).resolves.toBe('other');
    release();
    await first;
    await expect(lock.run('a', async () => 'again')).resolves.toBe('again');
  });
});
