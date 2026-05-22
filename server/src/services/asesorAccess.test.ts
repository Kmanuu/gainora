// ============================================================================
// asesorAccess.test.ts — Lógica pura del modo asesor B2B2C
// ============================================================================

import { describe, it, expect } from 'vitest';
import {
  generateInviteToken,
  inviteExpiresAt,
  checkInvitation,
  asesorCan,
  DEFAULT_ASESOR_PERMISSIONS,
  INVITATION_TTL_DAYS,
  TOKEN_LENGTH_BYTES,
} from './asesorAccess.js';

describe('generateInviteToken', () => {
  it('devuelve hex de 64 chars (32 bytes)', () => {
    const t = generateInviteToken();
    expect(t).toMatch(/^[a-f0-9]{64}$/);
    expect(t.length).toBe(TOKEN_LENGTH_BYTES * 2);
  });

  it('cada invocación da token distinto (entropía)', () => {
    const tokens = new Set<string>();
    for (let i = 0; i < 50; i++) {
      tokens.add(generateInviteToken());
    }
    expect(tokens.size).toBe(50);
  });
});

describe('inviteExpiresAt', () => {
  it('por defecto expira en 7 días', () => {
    const now = new Date('2026-05-22T10:00:00Z');
    const exp = inviteExpiresAt(now);
    const diffDays = (exp.getTime() - now.getTime()) / (24 * 60 * 60 * 1000);
    expect(diffDays).toBe(INVITATION_TTL_DAYS);
    expect(diffDays).toBe(7);
  });
});

describe('checkInvitation', () => {
  const baseInvite = {
    token: 'abc',
    expiresAt: new Date('2030-01-01'),
    acceptedAt: null as Date | null,
    invitedEmail: 'cliente@ejemplo.com',
  };

  it('OK si todo está en orden', () => {
    expect(checkInvitation(baseInvite, 'cliente@ejemplo.com')).toEqual({ ok: true });
  });

  it('NOT_FOUND si no hay invitación', () => {
    expect(checkInvitation(null, 'x@y.com')).toEqual({
      ok: false,
      reason: 'NOT_FOUND',
    });
  });

  it('ALREADY_ACCEPTED si ya fue aceptada antes', () => {
    expect(
      checkInvitation({ ...baseInvite, acceptedAt: new Date('2026-05-21') }, 'cliente@ejemplo.com'),
    ).toEqual({ ok: false, reason: 'ALREADY_ACCEPTED' });
  });

  it('EXPIRED si la fecha de expiración ya pasó', () => {
    expect(
      checkInvitation({ ...baseInvite, expiresAt: new Date('2020-01-01') }, 'cliente@ejemplo.com'),
    ).toEqual({ ok: false, reason: 'EXPIRED' });
  });

  it('EMAIL_MISMATCH si el usuario que acepta no es el invitado', () => {
    expect(checkInvitation(baseInvite, 'otro@ejemplo.com')).toEqual({
      ok: false,
      reason: 'EMAIL_MISMATCH',
    });
  });

  it('email match es case-insensitive y trim', () => {
    expect(checkInvitation(baseInvite, '  CLIENTE@ejemplo.com  ')).toEqual({ ok: true });
  });

  it('respeta el clock pasado para tests deterministas', () => {
    const future = new Date('2031-01-01');
    expect(checkInvitation(baseInvite, 'cliente@ejemplo.com', future)).toEqual({
      ok: false,
      reason: 'EXPIRED',
    });
  });
});

describe('asesorCan', () => {
  it('permissions vacío usa los DEFAULT', () => {
    expect(asesorCan([], 'client:read')).toBe(true);
    expect(asesorCan([], 'invoice:write')).toBe(true);
  });

  it('lista explícita permite solo lo listado', () => {
    expect(asesorCan(['client:read', 'invoice:read'], 'client:read')).toBe(true);
    expect(asesorCan(['client:read', 'invoice:read'], 'invoice:write')).toBe(false);
  });

  it('wildcard "*" permite cualquier permiso', () => {
    expect(asesorCan(['*'], 'invoice:write')).toBe(true);
    expect(asesorCan(['*'], 'tax:read')).toBe(true);
  });

  it('permission no listada Y no en defaults → false', () => {
    expect(asesorCan(['client:read'], 'tax:export')).toBe(false);
  });
});

describe('DEFAULT_ASESOR_PERMISSIONS', () => {
  it('incluye los permisos típicos de gestión fiscal', () => {
    const list = DEFAULT_ASESOR_PERMISSIONS as readonly string[];
    expect(list).toContain('invoice:write');
    expect(list).toContain('tax:read');
    expect(list).toContain('dashboard:financials');
  });

  it('NO incluye permisos de cambio de OWNER ni borrado del tenant', () => {
    const list = DEFAULT_ASESOR_PERMISSIONS as readonly string[];
    expect(list).not.toContain('tenant:delete');
    expect(list).not.toContain('owner:transfer');
    expect(list).not.toContain('tenant:demo');
  });
});
