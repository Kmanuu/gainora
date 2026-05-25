import { describe, it, expect } from 'vitest';
import { randomBytes } from 'node:crypto';
import {
  loadKey,
  encryptString,
  decryptString,
  reencryptString,
  parseEnvelope,
  isEncryptedEnvelope,
  EncryptionKeyError,
  EncryptionFormatError,
  EncryptionTamperError,
} from './serverEncryption';

const KEY = randomBytes(32);
const OTHER_KEY = randomBytes(32);

describe('loadKey', () => {
  it('acepta hex de 64 chars', () => {
    const hex = randomBytes(32).toString('hex');
    expect(loadKey(hex).length).toBe(32);
  });

  it('acepta base64 de 44 chars', () => {
    const b64 = randomBytes(32).toString('base64');
    expect(loadKey(b64).length).toBe(32);
  });

  it('falla si vacío', () => {
    expect(() => loadKey('')).toThrow(EncryptionKeyError);
    expect(() => loadKey(undefined)).toThrow(EncryptionKeyError);
    expect(() => loadKey(null)).toThrow(EncryptionKeyError);
  });

  it('falla si longitud incorrecta', () => {
    expect(() => loadKey('abc')).toThrow(EncryptionKeyError);
    expect(() => loadKey('a'.repeat(63))).toThrow(EncryptionKeyError);
  });
});

describe('encryptString + decryptString', () => {
  it('roundtrip con NIF', () => {
    const nif = '12345678Z';
    const env = encryptString(nif, KEY);
    expect(env).not.toContain(nif);
    expect(decryptString(env, KEY)).toBe(nif);
  });

  it('roundtrip con IBAN', () => {
    const iban = 'ES9121000418450200051332';
    const env = encryptString(iban, KEY);
    expect(decryptString(env, KEY)).toBe(iban);
  });

  it('roundtrip con string vacío', () => {
    const env = encryptString('', KEY);
    expect(decryptString(env, KEY)).toBe('');
  });

  it('roundtrip con caracteres unicode', () => {
    const s = 'ñáéíóú€中文';
    const env = encryptString(s, KEY);
    expect(decryptString(env, KEY)).toBe(s);
  });

  it('dos cifrados del mismo plaintext producen sobres distintos (IV aleatorio)', () => {
    const env1 = encryptString('hola', KEY);
    const env2 = encryptString('hola', KEY);
    expect(env1).not.toBe(env2);
    expect(decryptString(env1, KEY)).toBe('hola');
    expect(decryptString(env2, KEY)).toBe('hola');
  });

  it('descifrar con clave distinta lanza EncryptionTamperError', () => {
    const env = encryptString('secreto', KEY);
    expect(() => decryptString(env, OTHER_KEY)).toThrow(EncryptionTamperError);
  });

  it('descifrar sobre alterado lanza EncryptionTamperError', () => {
    const env = encryptString('secreto', KEY);
    const parts = env.split(':');
    // Corromper el ciphertext (último segmento) sin cambiar longitud
    const corrupted = Buffer.from(parts[3]!, 'base64');
    corrupted[0] = corrupted[0] === 0 ? 1 : 0;
    parts[3] = corrupted.toString('base64');
    expect(() => decryptString(parts.join(':'), KEY)).toThrow(EncryptionTamperError);
  });
});

describe('parseEnvelope', () => {
  it('rechaza partes incorrectas', () => {
    expect(() => parseEnvelope('v1:a:b')).toThrow(EncryptionFormatError);
  });

  it('rechaza versión desconocida', () => {
    const env = encryptString('x', KEY).replace(/^v1:/, 'v99:');
    expect(() => parseEnvelope(env)).toThrow(/v99/);
  });
});

describe('reencryptString', () => {
  it('rota clave preservando plaintext', () => {
    const env1 = encryptString('dato', KEY);
    const env2 = reencryptString(env1, KEY, OTHER_KEY);
    expect(env1).not.toBe(env2);
    expect(decryptString(env2, OTHER_KEY)).toBe('dato');
    // Vieja clave ya no descifra el nuevo sobre.
    expect(() => decryptString(env2, KEY)).toThrow(EncryptionTamperError);
  });
});

describe('isEncryptedEnvelope', () => {
  it('true para sobres válidos', () => {
    const env = encryptString('x', KEY);
    expect(isEncryptedEnvelope(env)).toBe(true);
  });

  it('false para strings normales', () => {
    expect(isEncryptedEnvelope('12345678Z')).toBe(false);
    expect(isEncryptedEnvelope('ES9121000418450200051332')).toBe(false);
    expect(isEncryptedEnvelope('v1:abc')).toBe(false);
  });
});
