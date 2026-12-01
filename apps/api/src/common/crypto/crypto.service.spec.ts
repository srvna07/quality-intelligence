import { CryptoService } from './crypto.service';

describe('CryptoService', () => {
  const crypto = new CryptoService();

  it('round-trips a value with a fresh IV each time', () => {
    const first = crypto.encrypt('s3cret value');
    const second = crypto.encrypt('s3cret value');
    expect(first).not.toBe(second);
    expect(first).toMatch(/^v1:[^:]+:[^:]+:[^:]+$/);
    expect(crypto.decrypt(first)).toBe('s3cret value');
  });

  it('rejects tampered ciphertext', () => {
    const [version, iv, tag, cipherText] = crypto.encrypt('value').split(':');
    const tampered = [version, iv, tag, Buffer.from('other').toString('base64')].join(':');
    expect(() => crypto.decrypt(tampered)).toThrow();
    expect(() => crypto.decrypt(`v9:${iv}:${tag}:${cipherText}`)).toThrow(
      'Unsupported encrypted value',
    );
  });

  it('passes through missing values', () => {
    expect(crypto.decryptOptional(null)).toBeNull();
  });
});
