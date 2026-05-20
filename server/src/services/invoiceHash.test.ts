import { describe, it, expect } from 'vitest';
import {
  GENESIS_HASH,
  QR_BASE_URL,
  computeInvoiceHash,
  buildQrPayload,
  auditPayload,
  type HashInput,
} from './invoiceHash.js';

const baseInput: HashInput = {
  emitterTaxId: 'B12345678',
  receiverTaxId: 'A87654321',
  seriesCode: 'A',
  number: 1,
  issueDate: '2026-05-20',
  subtotalNet: 100,
  totalVat: 21,
  totalGross: 121,
  previousHash: GENESIS_HASH,
};

describe('GENESIS_HASH', () => {
  it('es 64 ceros hex (semilla de cada serie)', () => {
    expect(GENESIS_HASH).toBe('0'.repeat(64));
    expect(GENESIS_HASH).toHaveLength(64);
  });
});

describe('computeInvoiceHash', () => {
  it('produce un SHA-256 hex de 64 chars', () => {
    const hash = computeInvoiceHash(baseInput);
    expect(hash).toHaveLength(64);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('es determinista: mismos inputs → mismo hash', () => {
    const a = computeInvoiceHash(baseInput);
    const b = computeInvoiceHash({ ...baseInput });
    expect(a).toBe(b);
  });

  it('cambia si cambia CUALQUIER campo (encadenado real)', () => {
    const base = computeInvoiceHash(baseInput);
    expect(computeInvoiceHash({ ...baseInput, number: 2 })).not.toBe(base);
    expect(computeInvoiceHash({ ...baseInput, issueDate: '2026-05-21' })).not.toBe(base);
    expect(computeInvoiceHash({ ...baseInput, totalGross: 121.01 })).not.toBe(base);
    expect(computeInvoiceHash({ ...baseInput, previousHash: 'a'.repeat(64) })).not.toBe(base);
    expect(computeInvoiceHash({ ...baseInput, emitterTaxId: 'B99999999' })).not.toBe(base);
    expect(computeInvoiceHash({ ...baseInput, seriesCode: 'R' })).not.toBe(base);
  });

  it('trata null en emitterTaxId/receiverTaxId como string vacía (no rompe)', () => {
    const hash = computeInvoiceHash({
      ...baseInput,
      emitterTaxId: null,
      receiverTaxId: null,
    });
    expect(hash).toHaveLength(64);
  });

  it('redondea importes a 2 decimales antes de hashear (estabilidad ante floats)', () => {
    // 100.001 y 100.005 deberían dar el MISMO hash que 100.00 / 100.01
    const h1 = computeInvoiceHash({ ...baseInput, subtotalNet: 100 });
    const h2 = computeInvoiceHash({ ...baseInput, subtotalNet: 100.001 });
    expect(h1).toBe(h2);
  });

  it('encadena correctamente: la 2ª factura usa el hash de la 1ª', () => {
    const hash1 = computeInvoiceHash({ ...baseInput, number: 1, previousHash: GENESIS_HASH });
    const hash2 = computeInvoiceHash({ ...baseInput, number: 2, previousHash: hash1 });
    expect(hash2).not.toBe(hash1);
    expect(hash2).toHaveLength(64);
  });
});

describe('buildQrPayload', () => {
  it('genera URL con el host VeriFactu placeholder', () => {
    const qr = buildQrPayload({
      emitterTaxId: 'B12345678',
      seriesCode: 'A',
      number: 1,
      issueDate: '2026-05-20',
      totalGross: 121,
      hash: 'a'.repeat(64),
    });
    expect(qr.startsWith(QR_BASE_URL)).toBe(true);
  });

  it('incluye nif, num, fecha, total y hash truncado (16 chars)', () => {
    const fullHash = 'abc123def456' + '0'.repeat(52);
    const qr = buildQrPayload({
      emitterTaxId: 'B12345678',
      seriesCode: 'A',
      number: 42,
      issueDate: '2026-05-20',
      totalGross: 121.5,
      hash: fullHash,
    });
    const params = new URL(qr).searchParams;
    expect(params.get('nif')).toBe('B12345678');
    expect(params.get('num')).toBe('A-42');
    expect(params.get('fecha')).toBe('2026-05-20');
    expect(params.get('total')).toBe('121.50');
    expect(params.get('hash')).toBe(fullHash.slice(0, 16));
  });

  it('admite emitterTaxId null (genera nif vacío en lugar de "null")', () => {
    const qr = buildQrPayload({
      emitterTaxId: null,
      seriesCode: 'A',
      number: 1,
      issueDate: '2026-05-20',
      totalGross: 100,
      hash: 'x'.repeat(64),
    });
    expect(new URL(qr).searchParams.get('nif')).toBe('');
  });
});

describe('auditPayload', () => {
  const invoice = {
    id: 'uuid-invoice-1',
    number: 7,
    status: 'ISSUED',
    issueDate: new Date('2026-05-20T15:30:00Z'),
    subtotalNet: '100.00',
    totalVat: '21.00',
    totalGross: '121.00',
    clientId: 'uuid-client-1',
  };

  it('serializa los campos clave + fuerza Number en los Decimal de Prisma', () => {
    const p = auditPayload(invoice);
    expect(p.invoiceId).toBe('uuid-invoice-1');
    expect(p.number).toBe(7);
    expect(p.status).toBe('ISSUED');
    expect(p.subtotalNet).toBe(100);
    expect(p.totalVat).toBe(21);
    expect(p.totalGross).toBe(121);
    expect(p.clientId).toBe('uuid-client-1');
  });

  it('issueDate sale como YYYY-MM-DD (sin hora)', () => {
    const p = auditPayload(invoice);
    expect(p.issueDate).toBe('2026-05-20');
  });

  it('admite invoice.number = null (factura DRAFT sin número aún)', () => {
    const p = auditPayload({ ...invoice, number: null });
    expect(p.number).toBeNull();
  });

  it('mergea extras al final (sin pisar campos canónicos)', () => {
    const p = auditPayload(invoice, { reason: 'voided', userId: 'u1' });
    expect(p).toMatchObject({
      invoiceId: 'uuid-invoice-1',
      reason: 'voided',
      userId: 'u1',
    });
  });
});
