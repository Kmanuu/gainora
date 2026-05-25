import { describe, it, expect } from 'vitest';
import {
  shortHashOf,
  publicVerificationUrl,
  computeIntegritySeal,
  buildVerificationResponse,
  type InvoiceForVerification,
} from './publicVerifier';

const GENESIS = '0'.repeat(64);

const SAMPLE: InvoiceForVerification = {
  fullHash: 'a1b2c3d4e5f6789012345678901234567890123456789012345678901234abcd',
  emisorPublicName: 'Manuel Laguna Prieto',
  fechaExpedicion: '2026-05-25',
  invoiceLabel: 'A-2026-0042',
  status: 'ISSUED',
  previousHash: GENESIS,
  verifactuStatus: 'VALIDATED',
};

describe('shortHashOf', () => {
  it('devuelve 8 chars', () => {
    expect(shortHashOf(SAMPLE.fullHash)).toBe('a1b2c3d4');
    expect(shortHashOf(SAMPLE.fullHash).length).toBe(8);
  });
});

describe('publicVerificationUrl', () => {
  it('construye URL correcta con default base', () => {
    expect(publicVerificationUrl(SAMPLE.fullHash)).toBe('https://verifica.gainora.app/a1b2c3d4');
  });

  it('acepta base custom', () => {
    expect(publicVerificationUrl(SAMPLE.fullHash, 'https://test')).toBe('https://test/a1b2c3d4');
  });
});

describe('computeIntegritySeal', () => {
  it('devuelve 32 chars hex', () => {
    const seal = computeIntegritySeal(SAMPLE);
    expect(seal).toMatch(/^[a-f0-9]{32}$/);
  });

  it('mismo input → mismo sello', () => {
    expect(computeIntegritySeal(SAMPLE)).toBe(computeIntegritySeal(SAMPLE));
  });

  it('cambio en cualquier campo → sello distinto', () => {
    const original = computeIntegritySeal(SAMPLE);
    const tampered = computeIntegritySeal({ ...SAMPLE, fechaExpedicion: '2026-05-26' });
    expect(original).not.toBe(tampered);
  });
});

describe('buildVerificationResponse', () => {
  it('factura existente y vigente → verified', () => {
    const r = buildVerificationResponse(SAMPLE, new Date('2026-05-25T10:00:00Z'));
    expect(r.status).toBe('verified');
    expect(r.publicData?.invoiceLabel).toBe('A-2026-0042');
    expect(r.humanMessage).toContain('Verificada');
    expect(r.humanMessage).toContain('Manuel Laguna');
  });

  it('factura null → not-found', () => {
    const r = buildVerificationResponse(null);
    expect(r.status).toBe('not-found');
    expect(r.humanMessage).toContain('No encontramos');
  });

  it('factura VOIDED → voided con mensaje informativo', () => {
    const r = buildVerificationResponse({ ...SAMPLE, status: 'VOIDED' });
    expect(r.status).toBe('voided');
    expect(r.humanMessage).toContain('ANULADA');
    expect(r.humanMessage).toContain('rectificativa');
  });

  it('NO expone NIFs ni importes en publicData', () => {
    const r = buildVerificationResponse(SAMPLE);
    const json = JSON.stringify(r);
    expect(json).not.toContain('importe');
    expect(json).not.toContain('NIF');
  });

  it('publicData incluye isFirstInChain correctamente', () => {
    const r1 = buildVerificationResponse(SAMPLE);
    expect(r1.publicData?.isFirstInChain).toBe(true);
    const r2 = buildVerificationResponse({ ...SAMPLE, previousHash: 'a'.repeat(64) });
    expect(r2.publicData?.isFirstInChain).toBe(false);
  });

  it('verifactuStatus null → "no-enviada"', () => {
    const r = buildVerificationResponse({ ...SAMPLE, verifactuStatus: null });
    expect(r.publicData?.verifactuStatus).toBe('no-enviada');
  });

  it('verifactuStatus VALIDATED se preserva', () => {
    const r = buildVerificationResponse(SAMPLE);
    expect(r.publicData?.verifactuStatus).toBe('VALIDATED');
  });

  it('integritySeal coincide con computeIntegritySeal', () => {
    const r = buildVerificationResponse(SAMPLE);
    expect(r.integritySeal).toBe(computeIntegritySeal(SAMPLE));
  });

  it('verifiedAt en formato ISO', () => {
    const r = buildVerificationResponse(SAMPLE, new Date('2026-05-25T10:00:00Z'));
    expect(r.publicData?.verifiedAt).toBe('2026-05-25T10:00:00.000Z');
  });
});
