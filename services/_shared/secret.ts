// AES-256-GCM for fields we must be able to read back (bank account numbers for payouts).
// Key comes from BANK_ENC_KEY (set in the server .env). No key means no saving: fail closed.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

function key(): Buffer {
  const k = process.env.BANK_ENC_KEY;
  if (!k || k.length < 16) throw new Error('BANK_ENC_KEY is not configured');
  return createHash('sha256').update(k).digest();
}
export function encryptField(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const enc = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function decryptField(blob: string): string {
  const [iv, tag, enc] = blob.split('.').map((x) => Buffer.from(x, 'base64'));
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
}
