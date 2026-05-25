import { describe, it, expect } from 'vitest';
import { buildBusinessSnapshot, type BusinessSnapshotInput } from './businessSnapshot';

function ok(): BusinessSnapshotInput {
  return {
    currentBalance: 15000,
    expectedPaymentsNext30d: 5000,
    expectedExpensesNext30d: 2000,
    taxAmountThisQuarter: 3000,
    topClientPctOfYear: 35,
    topClientName: 'Pedro García',
    monthlyAverageIncome: 4000,
  };
}

describe('buildBusinessSnapshot', () => {
  it('devuelve 3 cards', () => {
    const r = buildBusinessSnapshot(ok());
    expect(r.cards).toHaveLength(3);
    expect(r.cards.map((c) => c.id)).toEqual([
      'cashflow30d',
      'taxThisQuarter',
      'topClientConcentration',
    ]);
  });

  it('cashflow30d sano → verde', () => {
    const r = buildBusinessSnapshot(ok());
    const c = r.cards.find((x) => x.id === 'cashflow30d')!;
    expect(c.band).toBe('verde');
    expect(c.rawValue).toBe(18000);
  });

  it('cashflow30d negativo → rojo', () => {
    const r = buildBusinessSnapshot({
      ...ok(),
      currentBalance: 500,
      expectedPaymentsNext30d: 1000,
      expectedExpensesNext30d: 3000,
    });
    const c = r.cards.find((x) => x.id === 'cashflow30d')!;
    expect(c.band).toBe('rojo');
    expect(c.suggestedAction).toBeTruthy();
  });

  it('cashflow30d ajustado → ámbar', () => {
    const r = buildBusinessSnapshot({
      ...ok(),
      currentBalance: 1500,
      expectedPaymentsNext30d: 500,
      expectedExpensesNext30d: 500,
      monthlyAverageIncome: 4000,
    });
    const c = r.cards.find((x) => x.id === 'cashflow30d')!;
    expect(c.band).toBe('ámbar');
  });

  it('tax con caja suficiente → verde', () => {
    const r = buildBusinessSnapshot(ok());
    const c = r.cards.find((x) => x.id === 'taxThisQuarter')!;
    expect(c.band).toBe('verde');
  });

  it('tax sin caja → rojo con plan diario', () => {
    const r = buildBusinessSnapshot({
      ...ok(),
      currentBalance: 100,
      taxAmountThisQuarter: 3000,
    });
    const c = r.cards.find((x) => x.id === 'taxThisQuarter')!;
    expect(c.band).toBe('rojo');
    expect(c.suggestedAction).toContain('día');
  });

  it('tax cero → verde con mensaje específico', () => {
    const r = buildBusinessSnapshot({ ...ok(), taxAmountThisQuarter: 0 });
    const c = r.cards.find((x) => x.id === 'taxThisQuarter')!;
    expect(c.band).toBe('verde');
    expect(c.humanMessage.toLowerCase()).toContain('no toca pagar');
  });

  it('top client >70% → rojo con plan diversificación', () => {
    const r = buildBusinessSnapshot({ ...ok(), topClientPctOfYear: 85 });
    const c = r.cards.find((x) => x.id === 'topClientConcentration')!;
    expect(c.band).toBe('rojo');
    expect(c.suggestedAction).toContain('diversificar');
  });

  it('top client entre 50% y 70% → ámbar', () => {
    const r = buildBusinessSnapshot({ ...ok(), topClientPctOfYear: 60 });
    const c = r.cards.find((x) => x.id === 'topClientConcentration')!;
    expect(c.band).toBe('ámbar');
  });

  it('top client <50% → verde', () => {
    const r = buildBusinessSnapshot({ ...ok(), topClientPctOfYear: 35 });
    const c = r.cards.find((x) => x.id === 'topClientConcentration')!;
    expect(c.band).toBe('verde');
  });

  it('overallBand toma el peor de las 3 cards', () => {
    const r = buildBusinessSnapshot({
      ...ok(),
      topClientPctOfYear: 85,
    });
    expect(r.overallBand).toBe('rojo');
  });

  it('formattedValue usa formato es-ES con €', () => {
    const r = buildBusinessSnapshot(ok());
    const c = r.cards.find((x) => x.id === 'cashflow30d')!;
    expect(c.formattedValue).toContain('€');
  });

  it('top client name aparece en humanMessage si concentración alta', () => {
    const r = buildBusinessSnapshot({
      ...ok(),
      topClientPctOfYear: 80,
      topClientName: 'Acme Corp',
    });
    const c = r.cards.find((x) => x.id === 'topClientConcentration')!;
    expect(c.humanMessage).toContain('Acme Corp');
  });

  it('generatedAt es ISO', () => {
    const r = buildBusinessSnapshot(ok());
    expect(r.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });
});
