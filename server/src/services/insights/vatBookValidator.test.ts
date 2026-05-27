import { describe, it, expect } from 'vitest';
import {
  checkNegativeAmounts,
  checkInvalidVatRates,
  checkBaseTimesRate,
  checkDateRange,
  checkDuplicates,
  checkAggregateMatch,
  checkSoportadoOverRepercutido,
  checkUnusualRateConcentration,
  validateVatBook,
  type VatEntry,
} from './vatBookValidator.js';

const ok = (overrides: Partial<VatEntry> = {}): VatEntry => ({
  id: `e_${Math.random().toString(36).slice(2, 8)}`,
  date: '2026-03-15',
  base: 100,
  vatRate: 21,
  vatAmount: 21,
  kind: 'REPERCUTIDO',
  partyNif: 'B12345678',
  invoiceNumber: '2026/001',
  ...overrides,
});

describe('checkNegativeAmounts (E001)', () => {
  it('detecta cuota IVA negativa', () => {
    const r = checkNegativeAmounts([ok({ vatAmount: -21 })]);
    expect(r).toHaveLength(1);
    expect(r[0]!.code).toBe('E001');
    expect(r[0]!.severity).toBe('error');
  });
  it('detecta base negativa', () => {
    const r = checkNegativeAmounts([ok({ base: -100, vatAmount: -21 })]);
    expect(r).toHaveLength(1);
  });
  it('no detecta nada si todo es positivo', () => {
    expect(checkNegativeAmounts([ok(), ok()])).toEqual([]);
  });
});

describe('checkInvalidVatRates (E002)', () => {
  it('detecta tipo IVA 16% (inválido)', () => {
    const r = checkInvalidVatRates([ok({ vatRate: 16, vatAmount: 16 })]);
    expect(r).toHaveLength(1);
    expect(r[0]!.detail?.invalidRates).toContain(16);
  });
  it('acepta 0/4/10/21', () => {
    const entries = [
      ok({ vatRate: 0, vatAmount: 0 }),
      ok({ vatRate: 4, vatAmount: 4 }),
      ok({ vatRate: 10, vatAmount: 10 }),
      ok({ vatRate: 21, vatAmount: 21 }),
    ];
    expect(checkInvalidVatRates(entries)).toEqual([]);
  });
});

describe('checkBaseTimesRate (E003)', () => {
  it('detecta cuota incorrecta', () => {
    const r = checkBaseTimesRate([ok({ base: 100, vatRate: 21, vatAmount: 22 })]);
    expect(r).toHaveLength(1);
  });
  it('acepta diferencias de redondeo dentro de tolerancia', () => {
    // base 100,01 → 21,002 → registrado 21,00 (diff 0,002)
    const r = checkBaseTimesRate([ok({ base: 100.01, vatRate: 21, vatAmount: 21.0 })]);
    expect(r).toEqual([]);
  });
});

describe('checkDateRange (E004)', () => {
  it('detecta fechas fuera del rango', () => {
    const r = checkDateRange([ok({ date: '2025-12-31' }), ok({ date: '2026-04-01' })], {
      from: '2026-01-01',
      to: '2026-03-31',
    });
    expect(r).toHaveLength(1);
    expect(r[0]!.affectedEntryIds).toHaveLength(2);
  });
  it('acepta fechas dentro del rango', () => {
    const r = checkDateRange([ok({ date: '2026-03-15' })], {
      from: '2026-01-01',
      to: '2026-03-31',
    });
    expect(r).toEqual([]);
  });
});

describe('checkDuplicates (E005)', () => {
  it('detecta misma factura mismo NIF mismo día', () => {
    const r = checkDuplicates([
      ok({ id: 'a', partyNif: 'B11', date: '2026-03-15', invoiceNumber: '001' }),
      ok({ id: 'b', partyNif: 'B11', date: '2026-03-15', invoiceNumber: '001' }),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]!.affectedEntryIds).toEqual(['a', 'b']);
  });
  it('no detecta si difiere algo', () => {
    const r = checkDuplicates([
      ok({ id: 'a', partyNif: 'B11', invoiceNumber: '001' }),
      ok({ id: 'b', partyNif: 'B22', invoiceNumber: '001' }),
    ]);
    expect(r).toEqual([]);
  });
  it('ignora entries sin invoiceNumber', () => {
    const r = checkDuplicates([
      ok({ id: 'a', invoiceNumber: undefined }),
      ok({ id: 'b', invoiceNumber: undefined }),
    ]);
    expect(r).toEqual([]);
  });
});

describe('checkAggregateMatch (E006)', () => {
  it('detecta divergencia repercutido', () => {
    const entries = [ok({ vatAmount: 100, kind: 'REPERCUTIDO' })];
    const r = checkAggregateMatch(entries, {
      repercutidoQ: [50, 0, 0, 0], // 50 en libro vs 100 declarado
      soportadoQ: [0, 0, 0, 0],
    });
    expect(r).toHaveLength(1);
    expect(r[0]!.code).toBe('E006');
  });
  it('cuadra si suma == 303', () => {
    const entries = [ok({ vatAmount: 200, kind: 'REPERCUTIDO' })];
    const r = checkAggregateMatch(entries, {
      repercutidoQ: [200, 0, 0, 0],
      soportadoQ: [0, 0, 0, 0],
    });
    expect(r).toEqual([]);
  });
  it('tolerancia 0.5€ para redondeos', () => {
    const entries = [ok({ vatAmount: 200, kind: 'REPERCUTIDO' })];
    const r = checkAggregateMatch(entries, {
      repercutidoQ: [200.3, 0, 0, 0],
      soportadoQ: [0, 0, 0, 0],
    });
    expect(r).toEqual([]);
  });
});

describe('checkSoportadoOverRepercutido (W001)', () => {
  it('detecta 2 trimestres seguidos con sop > rep', () => {
    const entries: VatEntry[] = [
      // Q1
      ok({ id: 'a', date: '2026-01-15', kind: 'REPERCUTIDO', vatAmount: 100 }),
      ok({ id: 'b', date: '2026-02-15', kind: 'SOPORTADO', vatAmount: 200 }),
      // Q2
      ok({ id: 'c', date: '2026-04-15', kind: 'REPERCUTIDO', vatAmount: 100 }),
      ok({ id: 'd', date: '2026-05-15', kind: 'SOPORTADO', vatAmount: 300 }),
    ];
    const r = checkSoportadoOverRepercutido(entries);
    expect(r).toHaveLength(1);
    expect(r[0]!.code).toBe('W001');
    expect(r[0]!.detail?.offendingQuarters).toContain(2);
  });
  it('no detecta si sólo es 1 trimestre', () => {
    const entries: VatEntry[] = [
      ok({ date: '2026-01-15', kind: 'REPERCUTIDO', vatAmount: 50 }),
      ok({ date: '2026-02-15', kind: 'SOPORTADO', vatAmount: 200 }),
    ];
    expect(checkSoportadoOverRepercutido(entries)).toEqual([]);
  });
});

describe('checkUnusualRateConcentration (W002)', () => {
  it('detecta >40% al tipo 4%', () => {
    const entries = [
      ok({ id: 'a', vatRate: 4, vatAmount: 4 }),
      ok({ id: 'b', vatRate: 4, vatAmount: 4 }),
      ok({ id: 'c', vatRate: 4, vatAmount: 4 }),
      ok({ id: 'd', vatRate: 21, vatAmount: 21 }),
      ok({ id: 'e', vatRate: 21, vatAmount: 21 }),
    ];
    const r = checkUnusualRateConcentration(entries);
    expect(r).toHaveLength(1);
    expect(r[0]!.code).toBe('W002');
  });
  it('no detecta si <5 entries', () => {
    expect(checkUnusualRateConcentration([ok({ vatRate: 4, vatAmount: 4 })])).toEqual([]);
  });
});

describe('validateVatBook (orquestador)', () => {
  it('libro limpio → score 100, ok=true', () => {
    const r = validateVatBook({
      entries: [ok(), ok({ id: 'b', invoiceNumber: '2026/002' })],
      range: { from: '2026-01-01', to: '2026-03-31' },
    });
    expect(r.ok).toBe(true);
    expect(r.errorCount).toBe(0);
    expect(r.score).toBe(100);
    expect(r.humanSummary).toContain('limpio');
  });

  it('1 error baja score 15 puntos', () => {
    const r = validateVatBook({
      entries: [ok({ vatRate: 16, vatAmount: 16 })],
      range: { from: '2026-01-01', to: '2026-12-31' },
    });
    expect(r.errorCount).toBe(1);
    expect(r.score).toBe(85);
    expect(r.ok).toBe(false);
  });

  it('multiple errors stack', () => {
    const r = validateVatBook({
      entries: [
        ok({ id: 'a', vatRate: 16, vatAmount: 16 }), // E002
        ok({ id: 'b', vatAmount: -21 }), // E001
      ],
      range: { from: '2026-01-01', to: '2026-12-31' },
    });
    expect(r.errorCount).toBeGreaterThanOrEqual(2);
    expect(r.humanSummary).toContain('NO presentar');
  });

  it('combina con quarter390 si se provee', () => {
    const r = validateVatBook({
      entries: [ok({ vatAmount: 100, kind: 'REPERCUTIDO' })],
      range: { from: '2026-01-01', to: '2026-12-31' },
      quarter390: {
        repercutidoQ: [50, 0, 0, 0],
        soportadoQ: [0, 0, 0, 0],
      },
    });
    expect(r.issues.some((i) => i.code === 'E006')).toBe(true);
  });

  it('score nunca <0', () => {
    const entries: VatEntry[] = [];
    for (let i = 0; i < 20; i++) {
      entries.push(ok({ id: `e${i}`, vatRate: 16, vatAmount: 16 }));
    }
    const r = validateVatBook({
      entries,
      range: { from: '2026-01-01', to: '2026-12-31' },
    });
    expect(r.score).toBeGreaterThanOrEqual(0);
  });
});
