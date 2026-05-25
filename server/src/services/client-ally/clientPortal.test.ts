import { describe, it, expect } from 'vitest';
import {
  generateClientToken,
  verifyClientToken,
  buildClientPortalUrl,
  buildPortalPayload,
  generateTenantSecret,
  type ClientPortalConfig,
  type PortalInvoice,
} from './clientPortal';

const CONFIG: ClientPortalConfig = {
  tenantSlug: 'manuel-laguna',
  clientId: 'client-123',
  tenantSecret: 'super-secret-tenant-key',
};

describe('generateClientToken', () => {
  it('produce token determinista', () => {
    const t1 = generateClientToken(CONFIG);
    const t2 = generateClientToken(CONFIG);
    expect(t1).toBe(t2);
    expect(t1).toHaveLength(24);
  });

  it('cambia con cliente distinto', () => {
    const t1 = generateClientToken(CONFIG);
    const t2 = generateClientToken({ ...CONFIG, clientId: 'other' });
    expect(t1).not.toBe(t2);
  });

  it('cambia con tenant distinto', () => {
    const t1 = generateClientToken(CONFIG);
    const t2 = generateClientToken({ ...CONFIG, tenantSlug: 'other' });
    expect(t1).not.toBe(t2);
  });

  it('cambia con secret distinto', () => {
    const t1 = generateClientToken(CONFIG);
    const t2 = generateClientToken({ ...CONFIG, tenantSecret: 'other' });
    expect(t1).not.toBe(t2);
  });
});

describe('verifyClientToken', () => {
  it('acepta token válido', () => {
    const token = generateClientToken(CONFIG);
    expect(verifyClientToken(CONFIG, token)).toBe(true);
  });

  it('rechaza token incorrecto', () => {
    expect(verifyClientToken(CONFIG, 'wrong-token')).toBe(false);
  });

  it('rechaza si secret cambió', () => {
    const token = generateClientToken(CONFIG);
    expect(verifyClientToken({ ...CONFIG, tenantSecret: 'changed' }, token)).toBe(false);
  });
});

describe('buildClientPortalUrl', () => {
  it('URL formato esperado', () => {
    const r = buildClientPortalUrl(CONFIG);
    expect(r.publicUrl).toContain('https://portal.gainora.app/c/manuel-laguna/');
    expect(r.token).toHaveLength(24);
  });

  it('encodea tenantSlug con caracteres especiales', () => {
    const r = buildClientPortalUrl({ ...CONFIG, tenantSlug: 'manuel & co' });
    expect(r.publicUrl).toContain('manuel%20%26%20co');
  });

  it('emailSnippet menciona "siempre disponibles"', () => {
    const r = buildClientPortalUrl(CONFIG);
    expect(r.emailSnippet).toContain('siempre disponibles');
    expect(r.emailSnippet).toContain('No necesitas registro');
  });
});

describe('buildPortalPayload', () => {
  function invoice(overrides: Partial<PortalInvoice> = {}): PortalInvoice {
    return {
      id: '1',
      label: 'A-2026-0001',
      issueDate: '2026-01-15',
      amountTotal: 1000,
      amountPending: 0,
      status: 'PAID',
      pdfUrl: 'https://example.com/pdf',
      ...overrides,
    };
  }

  it('ordena facturas por fecha desc', () => {
    const r = buildPortalPayload({
      emisorName: 'Manuel',
      clientName: 'Pedro',
      invoices: [
        invoice({ id: '1', issueDate: '2026-01-15' }),
        invoice({ id: '2', issueDate: '2026-03-15' }),
        invoice({ id: '3', issueDate: '2026-02-15' }),
      ],
    });
    expect(r.invoices[0]!.id).toBe('2');
    expect(r.invoices[1]!.id).toBe('3');
    expect(r.invoices[2]!.id).toBe('1');
  });

  it('totalInvoiced suma TODAS las facturas', () => {
    const r = buildPortalPayload({
      emisorName: 'M',
      clientName: 'P',
      invoices: [
        invoice({ amountTotal: 500 }),
        invoice({ amountTotal: 700, status: 'VOIDED' }),
        invoice({ amountTotal: 300 }),
      ],
    });
    expect(r.totalInvoiced).toBe(1500);
  });

  it('totalPending solo cuenta ISSUED', () => {
    const r = buildPortalPayload({
      emisorName: 'M',
      clientName: 'P',
      invoices: [
        invoice({ id: 'a', amountPending: 500, status: 'ISSUED' }),
        invoice({ id: 'b', amountPending: 300, status: 'PAID' }),
        invoice({ id: 'c', amountPending: 200, status: 'ISSUED' }),
      ],
    });
    expect(r.totalPending).toBe(700);
  });

  it('lastUpdatedAt es ISO', () => {
    const r = buildPortalPayload({
      emisorName: 'M',
      clientName: 'P',
      invoices: [],
      now: new Date('2026-05-25T10:00:00Z'),
    });
    expect(r.lastUpdatedAt).toBe('2026-05-25T10:00:00.000Z');
  });

  it('payload vacío válido', () => {
    const r = buildPortalPayload({
      emisorName: 'M',
      clientName: 'P',
      invoices: [],
    });
    expect(r.totalInvoiced).toBe(0);
    expect(r.totalPending).toBe(0);
  });
});

describe('generateTenantSecret', () => {
  it('genera 64 hex chars', () => {
    const s = generateTenantSecret();
    expect(s).toHaveLength(64);
    expect(s).toMatch(/^[a-f0-9]{64}$/);
  });

  it('cada llamada produce secret distinto', () => {
    expect(generateTenantSecret()).not.toBe(generateTenantSecret());
  });
});
