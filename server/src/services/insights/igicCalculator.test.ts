import { describe, it, expect } from 'vitest';
import { calculateIgic, VALID_IGIC_RATES } from './igicCalculator.js';

describe('calculateIgic', () => {
  it('tipos válidos exportados', () => {
    expect(VALID_IGIC_RATES).toEqual([0, 3, 7, 9.5, 15, 20]);
  });

  it('factura única 7% IGIC', () => {
    const r = calculateIgic({
      charged: [{ base: 1000, rate: 7 }],
      paid: [],
    });
    expect(r.totalChargedBase).toBe(1000);
    expect(r.totalChargedQuota).toBe(70);
    expect(r.net).toBe(70);
  });

  it('compensa repercutido vs soportado', () => {
    const r = calculateIgic({
      charged: [{ base: 1000, rate: 7 }], // 70
      paid: [{ base: 500, rate: 7 }], // 35
    });
    expect(r.net).toBe(35);
  });

  it('IGIC a favor → net negativo', () => {
    const r = calculateIgic({
      charged: [{ base: 100, rate: 7 }],
      paid: [{ base: 1000, rate: 7 }],
    });
    expect(r.net).toBeLessThan(0);
    expect(r.humanMessage).toContain('favor');
  });

  it('breakdown por tipo', () => {
    const r = calculateIgic({
      charged: [
        { base: 100, rate: 7 },
        { base: 200, rate: 15 },
      ],
      paid: [],
    });
    expect(r.breakdown).toHaveLength(2);
  });

  it('tipo IGIC inválido (21%) → invalidLines', () => {
    const r = calculateIgic({
      charged: [{ base: 100, rate: 21 as 7 }], // forzar inválido
      paid: [],
    });
    expect(r.invalidLines).toBe(1);
    expect(r.isValid).toBe(false);
  });

  it('IGIC 0% es válido (exento)', () => {
    const r = calculateIgic({
      charged: [{ base: 500, rate: 0 }],
      paid: [],
    });
    expect(r.isValid).toBe(true);
    expect(r.totalChargedQuota).toBe(0);
  });

  it('humanMessage menciona Modelo 420', () => {
    const r = calculateIgic({
      charged: [{ base: 100, rate: 7 }],
      paid: [],
    });
    expect(r.humanMessage).toContain('420');
  });

  it('net 0 → mensaje cero', () => {
    const r = calculateIgic({ charged: [], paid: [] });
    expect(r.net).toBe(0);
    expect(r.humanMessage).toContain('cero');
  });

  it('tipo IGIC 9.5%', () => {
    const r = calculateIgic({
      charged: [{ base: 200, rate: 9.5 }],
      paid: [],
    });
    expect(r.totalChargedQuota).toBe(19);
  });
});
