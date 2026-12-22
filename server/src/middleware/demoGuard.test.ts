import { describe, it, expect } from 'vitest';
import { isBlockedForDemo } from './demoGuard.js';

describe('isBlockedForDemo', () => {
  it('deja leer y crear datos de negocio', () => {
    expect(isBlockedForDemo('GET', '/me')).toBe(false);
    expect(isBlockedForDemo('POST', '/invoices')).toBe(false);
    expect(isBlockedForDemo('PATCH', '/projects/1')).toBe(false);
    expect(isBlockedForDemo('POST', '/assistant/chat')).toBe(false);
  });
  it('bloquea lo que rompería la cuenta compartida', () => {
    expect(isBlockedForDemo('PATCH', '/me/password')).toBe(true);
    expect(isBlockedForDemo('PATCH', '/me/tenant')).toBe(true);
    expect(isBlockedForDemo('DELETE', '/demo/wipe')).toBe(true);
    expect(isBlockedForDemo('POST', '/demo/seed')).toBe(true);
    expect(isBlockedForDemo('POST', '/team')).toBe(true);
    expect(isBlockedForDemo('DELETE', '/clients/1')).toBe(true);
  });
  it('no confunde rutas que empiezan parecido', () => {
    expect(isBlockedForDemo('POST', '/members')).toBe(false);
  });
});
