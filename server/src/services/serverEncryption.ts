/**
 * Cifrado simétrico de columnas sensibles (NIF, IBAN, certificados FNMT).
 *
 * AES-256-GCM con clave de 32 bytes en `ENCRYPTION_KEY` (hex 64 chars o
 * base64 44 chars). IV aleatorio de 12 bytes por cifrado, tag de 16 bytes.
 *
 * El sobre (envelope) cifrado se serializa como
 *   v1:<base64(iv)>:<base64(tag)>:<base64(ciphertext)>
 * — el prefijo de versión permite rotación futura sin romper datos viejos.
 *
 * NO se cifra en la base con pgcrypto: hacerlo a nivel app evita enviar
 * la clave en cada query y mantiene el sobre como TEXT opaco que ningún
 * backup en claro pueda leer sin la clave.
 */
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGO = 'aes-256-gcm';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const VERSION = 'v1';

export class EncryptionKeyError extends Error {}
export class EncryptionFormatError extends Error {}
export class EncryptionTamperError extends Error {}

/**
 * Decodifica una clave en hex o base64 a un Buffer de 32 bytes.
 * Acepta ambos formatos para flexibilidad operativa.
 */
export function loadKey(raw: string | undefined | null): Buffer {
  if (!raw) {
    throw new EncryptionKeyError(
      'ENCRYPTION_KEY no configurada. Genera con `openssl rand -hex 32`.',
    );
  }

  const trimmed = raw.trim();

  if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length === KEY_BYTES * 2) {
    return Buffer.from(trimmed, 'hex');
  }

  try {
    const buf = Buffer.from(trimmed, 'base64');
    if (buf.length === KEY_BYTES) return buf;
  } catch {
    // cae al error abajo
  }

  throw new EncryptionKeyError(
    `ENCRYPTION_KEY debe ser 32 bytes (64 hex o 44 base64). Recibido ${trimmed.length} chars.`,
  );
}

export interface Envelope {
  version: string;
  iv: Buffer;
  tag: Buffer;
  ciphertext: Buffer;
}

function serialize(env: Envelope): string {
  return [
    env.version,
    env.iv.toString('base64'),
    env.tag.toString('base64'),
    env.ciphertext.toString('base64'),
  ].join(':');
}

export function parseEnvelope(serialized: string): Envelope {
  const parts = serialized.split(':');
  if (parts.length !== 4) {
    throw new EncryptionFormatError(
      `Envelope con formato inválido: esperaba 4 partes, vi ${parts.length}.`,
    );
  }
  const [version, ivB64, tagB64, ctB64] = parts as [string, string, string, string];
  if (version !== VERSION) {
    throw new EncryptionFormatError(`Versión de envelope no soportada: ${version}`);
  }
  const iv = Buffer.from(ivB64, 'base64');
  const tag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(ctB64, 'base64');

  if (iv.length !== IV_BYTES) {
    throw new EncryptionFormatError(`IV debe ser ${IV_BYTES} bytes, vi ${iv.length}.`);
  }
  if (tag.length !== TAG_BYTES) {
    throw new EncryptionFormatError(`Tag debe ser ${TAG_BYTES} bytes, vi ${tag.length}.`);
  }

  return { version, iv, tag, ciphertext };
}

/**
 * Cifra un string UTF-8 y devuelve el sobre serializado.
 * Reutilizar el mismo (iv, key) produce un fallo de seguridad — por eso
 * iv siempre es aleatorio nuevo.
 */
export function encryptString(plaintext: string, key: Buffer): string {
  if (key.length !== KEY_BYTES) {
    throw new EncryptionKeyError(`Clave debe ser ${KEY_BYTES} bytes, vi ${key.length}.`);
  }
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return serialize({ version: VERSION, iv, tag, ciphertext });
}

/**
 * Descifra un sobre serializado a string UTF-8.
 * Lanza EncryptionTamperError si el tag no coincide (datos alterados o
 * clave incorrecta).
 */
export function decryptString(serialized: string, key: Buffer): string {
  if (key.length !== KEY_BYTES) {
    throw new EncryptionKeyError(`Clave debe ser ${KEY_BYTES} bytes, vi ${key.length}.`);
  }
  const env = parseEnvelope(serialized);
  const decipher = createDecipheriv(ALGO, key, env.iv);
  decipher.setAuthTag(env.tag);
  try {
    const plaintext = Buffer.concat([decipher.update(env.ciphertext), decipher.final()]);
    return plaintext.toString('utf8');
  } catch (err) {
    throw new EncryptionTamperError(
      'No se pudo descifrar: tag inválido (datos alterados o clave incorrecta).',
    );
  }
}

/**
 * Re-cifra un sobre con una clave nueva. Útil para rotación.
 */
export function reencryptString(serialized: string, oldKey: Buffer, newKey: Buffer): string {
  const plaintext = decryptString(serialized, oldKey);
  return encryptString(plaintext, newKey);
}

/**
 * Devuelve true si la string parece un sobre cifrado (heurística para
 * helpers migrate-en-vivo).
 */
export function isEncryptedEnvelope(s: string): boolean {
  return /^v\d+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+:[A-Za-z0-9+/=]+$/.test(s);
}
