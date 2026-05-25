import { describe, it, expect } from 'vitest';
import { buildYearlyWrapped, type YearlyWrappedInput } from './yearlyWrapped';

function input(overrides: Partial<YearlyWrappedInput> = {}): YearlyWrappedInput {
  return {
    year: 2026,
    userName: 'Manuel',
    netIncome: 47230,
    previousYearNetIncome: 42000,
    bestMonth: 9,
    bestMonthAmount: 8400,
    worstMonth: 8,
    worstMonthAmount: 1200,
    totalInvoices: 47,
    uniqueClients: 12,
    topClient: { name: 'Pedro García SL', pctOfTotal: 35 },
    totalIrpfWithheld: 7000,
    totalVatCollected: 9800,
    totalDeductibleExpenses: 12000,
    ...overrides,
  };
}

describe('buildYearlyWrapped', () => {
  it('genera ≥6 segmentos', () => {
    const r = buildYearlyWrapped(input());
    expect(r.segments.length).toBeGreaterThanOrEqual(6);
  });

  it('opening saluda al usuario', () => {
    const r = buildYearlyWrapped(input());
    expect(r.segments[0]!.text).toContain('Manuel');
    expect(r.segments[0]!.text).toContain('2026');
  });

  it('total dice cifra correcta', () => {
    const r = buildYearlyWrapped(input());
    const total = r.segments.find((s) => s.id === 'total');
    expect(total?.text).toContain('47');
  });

  it('crecimiento positivo dice "más" + Enhorabuena', () => {
    const r = buildYearlyWrapped(input());
    const compare = r.segments.find((s) => s.id === 'compare-year');
    expect(compare?.text.toLowerCase()).toContain('más');
    expect(compare?.text.toLowerCase()).toContain('enhorabuena');
  });

  it('decrecimiento dice "menos" + tono empático', () => {
    const r = buildYearlyWrapped(input({ netIncome: 30000, previousYearNetIncome: 42000 }));
    const compare = r.segments.find((s) => s.id === 'compare-year');
    expect(compare?.text.toLowerCase()).toContain('menos');
    expect(compare?.text.toLowerCase()).toContain('importante');
  });

  it('sin previousYearNetIncome omite comparativa', () => {
    const r = buildYearlyWrapped(input({ previousYearNetIncome: null }));
    expect(r.segments.find((s) => s.id === 'compare-year')).toBeUndefined();
  });

  it('mejor mes nombrado en castellano', () => {
    const r = buildYearlyWrapped(input({ bestMonth: 9 }));
    expect(r.segments.find((s) => s.id === 'best-month')?.text).toContain('septiembre');
  });

  it('estacionalidad alta dispara warning', () => {
    const r = buildYearlyWrapped(input({ bestMonthAmount: 10000, worstMonthAmount: 1000 }));
    expect(r.segments.find((s) => s.id === 'best-month')?.text).toContain('estacionalidad');
  });

  it('top client > 70% incluye warning de fragilidad', () => {
    const r = buildYearlyWrapped(input({ topClient: { name: 'X SL', pctOfTotal: 80 } }));
    expect(r.segments.find((s) => s.id === 'top-client')?.text).toContain('frágil');
  });

  it('cifras fiscales mencionan IVA e IRPF', () => {
    const r = buildYearlyWrapped(input());
    const fiscal = r.segments.find((s) => s.id === 'fiscal');
    expect(fiscal?.text).toContain('IVA');
    expect(fiscal?.text).toContain('IRPF');
  });

  it('cierre menciona siguiente año', () => {
    const r = buildYearlyWrapped(input({ year: 2026 }));
    const closing = r.segments[r.segments.length - 1]!;
    expect(closing.text).toContain('2027');
  });

  it('fullNarration es la concatenación de todos los segmentos', () => {
    const r = buildYearlyWrapped(input());
    const joined = r.segments.map((s) => s.text).join(' ');
    expect(r.fullNarration).toBe(joined);
  });

  it('totalSeconds es suma de estimatedSeconds', () => {
    const r = buildYearlyWrapped(input());
    expect(r.totalSeconds).toBe(r.segments.reduce((s, x) => s + x.estimatedSeconds, 0));
  });

  it('visuales tienen kind explícito', () => {
    const r = buildYearlyWrapped(input());
    for (const s of r.segments) {
      expect(['big-number', 'comparison', 'leaderboard', 'plain']).toContain(s.visual.kind);
    }
  });

  it('cantidades formateadas en es-ES con "euros"', () => {
    const r = buildYearlyWrapped(input());
    expect(r.fullNarration).toContain('euros');
  });
});
