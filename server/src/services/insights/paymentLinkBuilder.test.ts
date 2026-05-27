import { describe, it, expect } from 'vitest';
import { buildPaymentLinks } from './paymentLinkBuilder.js';

describe('buildPaymentLinks', () => {
  it('genera SEPA si hay IBAN', () => {
    const r = buildPaymentLinks({
      invoiceNumber: '2026/001',
      amount: 1210.5,
      iban: 'ES9121000418450200051332',
      beneficiaryName: 'Manuel Laguna',
    });
    const sepa = r.methods.find((m) => m.type === 'SEPA');
    expect(sepa?.available).toBe(true);
    expect(sepa?.humanInstructions).toContain('ES9121000418450200051332');
    expect(sepa?.humanInstructions).toContain('Manuel Laguna');
  });

  it('SEPA marcado no disponible si falta IBAN', () => {
    const r = buildPaymentLinks({ invoiceNumber: '2026/001', amount: 100 });
    const sepa = r.methods.find((m) => m.type === 'SEPA');
    expect(sepa?.available).toBe(false);
  });

  it('Bizum URI bien formado', () => {
    const r = buildPaymentLinks({
      invoiceNumber: '2026/001',
      amount: 100,
      bizumPhone: '666555444',
    });
    const bizum = r.methods.find((m) => m.type === 'BIZUM');
    expect(bizum?.uri).toContain('bizum://send');
    expect(bizum?.uri).toContain('phone=666555444');
    expect(bizum?.uri).toContain('amount=100');
    expect(bizum?.uri).toContain('Factura%202026%2F001');
  });

  it('PayPal URI usa paypal.me con importe', () => {
    const r = buildPaymentLinks({
      invoiceNumber: '2026/001',
      amount: 1210.5,
      paypalUser: 'manuel',
    });
    const pp = r.methods.find((m) => m.type === 'PAYPAL');
    expect(pp?.uri).toBe('https://paypal.me/manuel/1210.50EUR');
  });

  it('PayPal limpia @ inicial', () => {
    const r = buildPaymentLinks({
      invoiceNumber: '2026/001',
      amount: 100,
      paypalUser: '@manuel',
    });
    expect(r.methods.find((m) => m.type === 'PAYPAL')?.uri).toContain('paypal.me/manuel/');
  });

  it('Portal usa URL provista', () => {
    const r = buildPaymentLinks({
      invoiceNumber: '2026/001',
      amount: 100,
      portalUrl: 'https://gainora.app/pay/abc123',
    });
    const portal = r.methods.find((m) => m.type === 'PORTAL');
    expect(portal?.uri).toBe('https://gainora.app/pay/abc123');
  });

  it('emailBlock incluye sólo métodos disponibles', () => {
    const r = buildPaymentLinks({
      invoiceNumber: '2026/001',
      amount: 100,
      iban: 'ES12...',
      bizumPhone: '666555444',
    });
    expect(r.emailBlock).toContain('SEPA');
    expect(r.emailBlock).toContain('Bizum');
    expect(r.emailBlock).not.toContain('PayPal');
  });

  it('concept = "Factura X"', () => {
    const r = buildPaymentLinks({
      invoiceNumber: '2026/050',
      amount: 100,
    });
    expect(r.concept).toBe('Factura 2026/050');
  });

  it('todos los métodos están listados', () => {
    const r = buildPaymentLinks({ invoiceNumber: '1', amount: 100 });
    const types = r.methods.map((m) => m.type);
    expect(types).toEqual(['SEPA', 'BIZUM', 'PAYPAL', 'PORTAL']);
  });
});
