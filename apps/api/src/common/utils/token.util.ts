import { createHash, randomBytes } from 'crypto';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const generateToken = (bytes: number) => randomBytes(bytes).toString('base64url');
