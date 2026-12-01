import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'crypto';
import { getConfig } from '../config/env.config';
import {
  ENCRYPTED_VALUE_SEPARATOR,
  ENCRYPTION_ALGORITHM,
  ENCRYPTION_FORMAT_VERSION,
  ENCRYPTION_IV_BYTES,
} from '../constants';

const ENCODING = 'base64';

@Injectable()
export class CryptoService {
  private readonly key = getConfig().ENCRYPTION_KEY;

  encrypt(plainText: string): string {
    const iv = randomBytes(ENCRYPTION_IV_BYTES);
    const cipher = createCipheriv(ENCRYPTION_ALGORITHM, this.key, iv);
    const cipherText = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
    return [
      ENCRYPTION_FORMAT_VERSION,
      iv.toString(ENCODING),
      cipher.getAuthTag().toString(ENCODING),
      cipherText.toString(ENCODING),
    ].join(ENCRYPTED_VALUE_SEPARATOR);
  }

  decrypt(payload: string): string {
    const [version, iv, authTag, cipherText] = payload.split(ENCRYPTED_VALUE_SEPARATOR);
    if (version !== ENCRYPTION_FORMAT_VERSION || !iv || !authTag || !cipherText) {
      throw new Error('Unsupported encrypted value');
    }
    const decipher = createDecipheriv(ENCRYPTION_ALGORITHM, this.key, Buffer.from(iv, ENCODING));
    decipher.setAuthTag(Buffer.from(authTag, ENCODING));
    return Buffer.concat([
      decipher.update(Buffer.from(cipherText, ENCODING)),
      decipher.final(),
    ]).toString('utf8');
  }

  decryptOptional(payload: string | null): string | null {
    return payload ? this.decrypt(payload) : null;
  }
}
