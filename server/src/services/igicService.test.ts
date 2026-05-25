import { describe, it, expect } from 'vitest';
import { build420Summary, isValidIgicRate, IGIC_RATES, type IgicQuarterInput } from './igicService';

describe('IGIC_RATES', () => {
  it('contiene los 6 tipos vigentes 2026', () => {
    expect(IGIC_RATES).toEqual([0, 3, 7, 9.5, 15, 20]);
  });
});

describe('isValidIgicRate', () => {
  it('acepta los tipos canónicos', () => {
    expect(isValidIgicRate(0)).toBe(true);
    expect(isValidIgicRate(7)).toBe(true);
    expect(isValidIgicRate(9.5)).toBe(true);
    expect(isValidIgicRate(20)).toBe(true);
  });
  it('rechaza tipos no canarios', () => {
    expect(isValidIgicRate(21)).toBe(false);
    expect(isValidIgicRate(10)).toBe(false);
    expect(isValidIgicRate(4)).toBe(false);
  });
});

describe('build420Summary', () => {
  it('Q vacío: todo a 0, ni a ingresar ni a compensar', () => {
    const out = build420Summary({
      year: 2026,
      quarter: 1,
      repercutido: [],
      soportadoDeducible: [],
    });
    expect(out.totalRepercutido).toBe(0);
    expect(out.totalSoportadoDeducible).toBe(0);
    expect(out.aIngresar).toBe(0);
    expect(out.aCompensar).toBe(0);
    expect(out.repercutidoBreakdown).toEqual([]);
  });

  it('repercutido > soportado → a ingresar', () => {
    const out = build420Summary({
      year: 2026,
      quarter: 1,
      repercutido: [{ rate: 7, base: 1000, quota: 70 }],
      soportadoDeducible: [{ rate: 7, base: 200, quota: 14 }],
    });
    expect(out.totalRepercutido).toBe(70);
    expect(out.totalSoportadoDeducible).toBe(14);
    expect(out.aIngresar).toBe(56);
    expect(out.aCompensar).toBe(0);
  });

  it('soportado > repercutido → a compensar', () => {
    const out = build420Summary({
      year: 2026,
      quarter: 2,
      repercutido: [{ rate: 7, base: 100, quota: 7 }],
      soportadoDeducible: [{ rate: 7, base: 1000, quota: 70 }],
    });
    expect(out.aIngresar).toBe(0);
    expect(out.aCompensar).toBe(63);
  });

  it('aplica saldo a compensar anterior', () => {
    const out = build420Summary({
      year: 2026,
      quarter: 2,
      repercutido: [{ rate: 7, base: 1000, quota: 70 }],
      soportadoDeducible: [{ rate: 7, base: 200, quota: 14 }],
      saldoACompensarAnterior: 30,
    });
    // 70 - 14 - 30 = 26
    expect(out.resultadoLiquidacion).toBe(26);
    expect(out.aIngresar).toBe(26);
  });

  it('agrega por tipo manteniendo desglose', () => {
    const out = build420Summary({
      year: 2026,
      quarter: 3,
      repercutido: [
        { rate: 7, base: 500, quota: 35 },
        { rate: 7, base: 300, quota: 21 },
        { rate: 3, base: 1000, quota: 30 },
        { rate: 15, base: 200, quota: 30 },
      ],
      soportadoDeducible: [],
    });
    const rep7 = out.repercutidoBreakdown.find((l) => l.rate === 7);
    expect(rep7?.base).toBe(800);
    expect(rep7?.quota).toBe(56);
    expect(out.repercutidoBreakdown.find((l) => l.rate === 3)?.base).toBe(1000);
    expect(out.repercutidoBreakdown.find((l) => l.rate === 15)?.base).toBe(200);
    expect(out.totalRepercutido).toBe(116);
  });

  it('soporta los 6 tipos vigentes en un solo trimestre', () => {
    const out = build420Summary({
      year: 2026,
      quarter: 4,
      repercutido: IGIC_RATES.map((r) => ({ rate: r, base: 100, quota: r })),
      soportadoDeducible: [],
    });
    // 6 tipos: rate 0 con base 100, quota 0 SÍ se incluye porque base > 0
    expect(out.repercutidoBreakdown).toHaveLength(6);
    expect(out.totalRepercutido).toBe(0 + 3 + 7 + 9.5 + 15 + 20);
  });

  it('descarta tipos no canarios (defensivo)', () => {
    const out = build420Summary({
      year: 2026,
      quarter: 1,
      // 21 no es IGIC, debe ser ignorado
      repercutido: [{ rate: 21 as 7, base: 500, quota: 105 }],
      soportadoDeducible: [],
    });
    expect(out.totalRepercutido).toBe(0);
    expect(out.repercutidoBreakdown).toEqual([]);
  });

  it('preserva year y quarter en output', () => {
    const out = build420Summary({
      year: 2027,
      quarter: 4,
      repercutido: [],
      soportadoDeducible: [],
    });
    expect(out.year).toBe(2027);
    expect(out.quarter).toBe(4);
  });

  it('redondeo a 2 decimales en muchas filas', () => {
    const out = build420Summary({
      year: 2026,
      quarter: 1,
      repercutido: Array.from({ length: 50 }, () => ({
        rate: 7,
        base: 33.33,
        quota: 2.33,
      })),
      soportadoDeducible: [],
    });
    expect(out.totalRepercutido).toBe(116.5);
  });

  it('caso real: bar tinerfeño Q1 — comidas (7%), tabaco (20%), gastos local (7%)', () => {
    const out = build420Summary({
      year: 2026,
      quarter: 1,
      repercutido: [
        { rate: 7, base: 15000, quota: 1050 },
        { rate: 20, base: 2000, quota: 400 },
      ],
      soportadoDeducible: [
        { rate: 7, base: 6000, quota: 420 }, // alimentos
        { rate: 7, base: 1200, quota: 84 }, // suministros
      ],
    });
    expect(out.totalRepercutido).toBe(1450);
    expect(out.totalSoportadoDeducible).toBe(504);
    expect(out.aIngresar).toBe(946);
  });
});
