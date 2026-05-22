// ============================================================================
// auditLog.test.ts — Helpers puros del middleware de audit
// ============================================================================
// El middleware en sí depende de Express + Prisma — lo testeamos a través
// de las funciones puras `normalizePath` y `anonymizeIp` que son las que
// hacen la lógica importante.
// ============================================================================

import { describe, it, expect } from 'vitest';
import { normalizePath, anonymizeIp } from './auditLog.js';

describe('normalizePath', () => {
  it('limpia query string y deja la ruta', () => {
    expect(normalizePath('/api/v1/clients?search=foo&page=2')).toEqual({
      path: '/api/v1/clients',
      resourceId: null,
    });
  });

  it('reemplaza UUID por :id y lo extrae como resourceId', () => {
    const out = normalizePath('/api/v1/clients/abc12345-1234-1234-1234-123456789abc');
    expect(out.path).toBe('/api/v1/clients/:id');
    expect(out.resourceId).toBe('abc12345-1234-1234-1234-123456789abc');
  });

  it('reemplaza varios UUIDs y guarda el primero como resourceId', () => {
    const out = normalizePath(
      '/api/v1/clients/abc12345-1234-1234-1234-123456789abc/projects/def00000-0000-0000-0000-000000000def',
    );
    expect(out.path).toBe('/api/v1/clients/:id/projects/:id');
    expect(out.resourceId).toBe('abc12345-1234-1234-1234-123456789abc');
  });

  it('reconoce UUIDs en mayúsculas', () => {
    const out = normalizePath('/api/v1/invoices/ABC12345-1234-1234-1234-123456789ABC');
    expect(out.path).toBe('/api/v1/invoices/:id');
    expect(out.resourceId).toBe('ABC12345-1234-1234-1234-123456789ABC');
  });

  it('no toca rutas sin UUID', () => {
    expect(normalizePath('/api/v1/me')).toEqual({ path: '/api/v1/me', resourceId: null });
  });
});

describe('anonymizeIp', () => {
  it('IPv4 trunca el último octeto a 0 (RGPD-friendly /24)', () => {
    expect(anonymizeIp('192.168.1.42')).toBe('192.168.1.0');
    expect(anonymizeIp('10.0.0.1')).toBe('10.0.0.0');
  });

  it('IPv4 mapeada como IPv6 (::ffff:1.2.3.4) se trata como IPv4', () => {
    expect(anonymizeIp('::ffff:192.168.1.42')).toBe('192.168.1.0');
  });

  it('IPv6 trunca a /64 (primeros 4 grupos)', () => {
    expect(anonymizeIp('2001:0db8:85a3:0000:0000:8a2e:0370:7334')).toBe('2001:0db8:85a3:0000::');
  });

  it('undefined → null (caso headless / tests)', () => {
    expect(anonymizeIp(undefined)).toBeNull();
  });

  it('cadena vacía → null', () => {
    expect(anonymizeIp('')).toBeNull();
  });
});
