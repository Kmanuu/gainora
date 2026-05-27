import { describe, it, expect } from 'vitest';
import { generateRecurringInvoices, type RecurringContract } from './recurringInvoiceGenerator.js';

const contract = (overrides: Partial<RecurringContract> = {}): RecurringContract => ({
  id: 'c1',
  clientId: 'cli1',
  clientName: 'Acme S.L.',
  amountPerPeriod: 100,
  vatRate: 21,
  frequency: 'MONTHLY',
  startsAt: '2026-01-01',
  description: 'Suscripción mensual',
  ...overrides,
});

describe('generateRecurringInvoices', () => {
  it('mensual con start el día 1 → factura el día 1 sin prorratear', () => {
    const r = generateRecurringInvoices([contract({ startsAt: '2026-01-01' })], {
      from: '2026-01-01',
      to: '2026-03-31',
    });
    expect(r).toHaveLength(3);
    expect(r[0]!.issueDate).toBe('2026-01-01');
    expect(r[0]!.isProrated).toBe(false);
    expect(r[0]!.base).toBe(100);
    expect(r[1]!.issueDate).toBe('2026-02-01');
    expect(r[2]!.issueDate).toBe('2026-03-01');
  });

  it('mensual con start a mitad de mes → primera factura prorrateada', () => {
    const r = generateRecurringInvoices([contract({ startsAt: '2026-01-15' })], {
      from: '2026-01-01',
      to: '2026-02-28',
    });
    expect(r[0]!.isProrated).toBe(true);
    expect(r[0]!.issueDate).toBe('2026-01-15');
    // Enero: 31 días, días reales 15-31 = 17 → base 100 * 17/31 = 54.84
    expect(r[0]!.base).toBeCloseTo(54.84, 1);
    expect(r[1]!.isProrated).toBe(false);
    expect(r[1]!.base).toBe(100);
  });

  it('trimestral genera 1 factura por trimestre', () => {
    const r = generateRecurringInvoices(
      [contract({ frequency: 'QUARTERLY', startsAt: '2026-01-01', amountPerPeriod: 300 })],
      { from: '2026-01-01', to: '2026-12-31' },
    );
    expect(r).toHaveLength(4);
    expect(r[0]!.periodStart).toBe('2026-01-01');
    expect(r[0]!.periodEnd).toBe('2026-03-31');
    expect(r[3]!.periodStart).toBe('2026-10-01');
  });

  it('bimestral 6 ocurrencias al año', () => {
    const r = generateRecurringInvoices(
      [contract({ frequency: 'BIMONTHLY', startsAt: '2026-01-01' })],
      { from: '2026-01-01', to: '2026-12-31' },
    );
    expect(r).toHaveLength(6);
  });

  it('anual 1 factura al año', () => {
    const r = generateRecurringInvoices(
      [contract({ frequency: 'ANNUAL', startsAt: '2026-01-01', amountPerPeriod: 1200 })],
      { from: '2026-01-01', to: '2026-12-31' },
    );
    expect(r).toHaveLength(1);
    expect(r[0]!.periodEnd).toBe('2026-12-31');
  });

  it('respeta endsAt', () => {
    const r = generateRecurringInvoices([contract({ endsAt: '2026-06-30' })], {
      from: '2026-01-01',
      to: '2026-12-31',
    });
    expect(r).toHaveLength(6); // ene-jun
    expect(r[r.length - 1]!.issueDate).toBe('2026-06-01');
  });

  it('IVA y total se calculan', () => {
    const r = generateRecurringInvoices([contract({ amountPerPeriod: 100, vatRate: 21 })], {
      from: '2026-01-01',
      to: '2026-01-31',
    });
    expect(r[0]!.base).toBe(100);
    expect(r[0]!.vat).toBe(21);
    expect(r[0]!.total).toBe(121);
  });

  it('IRPF se resta del total', () => {
    const r = generateRecurringInvoices(
      [contract({ amountPerPeriod: 100, vatRate: 21, irpfPercent: 15 })],
      { from: '2026-01-01', to: '2026-01-31' },
    );
    expect(r[0]!.irpf).toBe(15);
    expect(r[0]!.total).toBe(106); // 100 + 21 - 15
  });

  it('idempotencia con alreadyIssued', () => {
    const issued = new Set<string>();
    issued.add('c1@2026-01-01');
    issued.add('c1@2026-02-01');
    const r = generateRecurringInvoices([contract({ startsAt: '2026-01-01' })], {
      from: '2026-01-01',
      to: '2026-03-31',
      alreadyIssued: issued,
    });
    expect(r).toHaveLength(1);
    expect(r[0]!.issueDate).toBe('2026-03-01');
  });

  it('prorate=false desactiva prorrateo', () => {
    const r = generateRecurringInvoices([contract({ startsAt: '2026-01-15', prorate: false })], {
      from: '2026-01-01',
      to: '2026-02-28',
    });
    expect(r[0]!.isProrated).toBe(false);
    expect(r[0]!.base).toBe(100); // sin prorratear
  });

  it('ordenado por fecha de emisión', () => {
    const c1 = contract({ id: 'c1', startsAt: '2026-02-01' });
    const c2 = contract({ id: 'c2', startsAt: '2026-01-01' });
    const r = generateRecurringInvoices([c1, c2], {
      from: '2026-01-01',
      to: '2026-03-31',
    });
    for (let i = 1; i < r.length; i++) {
      expect(r[i]!.issueDate >= r[i - 1]!.issueDate).toBe(true);
    }
  });

  it('múltiples contratos no se confunden', () => {
    const c1 = contract({ id: 'c1', clientName: 'A' });
    const c2 = contract({ id: 'c2', clientName: 'B' });
    const r = generateRecurringInvoices([c1, c2], {
      from: '2026-01-01',
      to: '2026-01-31',
    });
    expect(r).toHaveLength(2);
    const names = r.map((x) => x.clientName);
    expect(names).toContain('A');
    expect(names).toContain('B');
  });
});
