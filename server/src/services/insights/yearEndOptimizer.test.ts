import { describe, it, expect } from 'vitest';
import {
  suggestYearEndOptimizations,
  buildYearEndSummary,
  type YearEndInput,
} from './yearEndOptimizer';

function baseInput(): YearEndInput {
  return {
    year: 2026,
    today: new Date('2026-11-15'),
    netIncomeYTD: 35000,
    deductibleExpensesYTD: 8000,
    marginalIrpfRate: 0.3,
    pensionPlanContributionYTD: 0,
    donationsYTD: 0,
    age: 35,
    yearsAsFreelance: 5,
    hasOwnedOffice: false,
    hasDependents: false,
  };
}

describe('suggestYearEndOptimizations', () => {
  it('fuera de ventana (mayo) → array vacío', () => {
    const input = { ...baseInput(), today: new Date('2026-05-15') };
    expect(suggestYearEndOptimizations(input)).toEqual([]);
  });

  it('en noviembre dispara reglas relevantes', () => {
    const out = suggestYearEndOptimizations(baseInput());
    expect(out.length).toBeGreaterThan(0);
  });

  it('plan pensiones: si no has aportado, sugiere hasta 1500€', () => {
    const out = suggestYearEndOptimizations(baseInput());
    const pension = out.find((s) => s.ruleId === 'pension-plan');
    expect(pension).toBeTruthy();
    expect(pension!.estimatedSavingsEur).toBeCloseTo(1500 * 0.3, 1);
  });

  it('plan pensiones: ya aportado el máximo, no sugiere', () => {
    const input = { ...baseInput(), pensionPlanContributionYTD: 1500 };
    const out = suggestYearEndOptimizations(input);
    expect(out.find((s) => s.ruleId === 'pension-plan')).toBeUndefined();
  });

  it('donaciones: si has donado <50€, sugiere primer tramo', () => {
    const out = suggestYearEndOptimizations(baseInput());
    expect(out.find((s) => s.ruleId === 'donation-first-tier')).toBeTruthy();
  });

  it('donaciones: si ya cubierto, no sugiere primer tramo', () => {
    const input = { ...baseInput(), donationsYTD: 250 };
    const out = suggestYearEndOptimizations(input);
    expect(out.find((s) => s.ruleId === 'donation-first-tier')).toBeUndefined();
  });

  it('adelanto gastos: alto income con bajo ratio gastos lo dispara', () => {
    const input = { ...baseInput(), netIncomeYTD: 40000, deductibleExpensesYTD: 5000 };
    const out = suggestYearEndOptimizations(input);
    expect(out.find((s) => s.ruleId === 'advance-expenses')).toBeTruthy();
  });

  it('adelanto gastos: con ratio >50% NO dispara', () => {
    const input = {
      ...baseInput(),
      netIncomeYTD: 30000,
      deductibleExpensesYTD: 18000,
    };
    const out = suggestYearEndOptimizations(input);
    expect(out.find((s) => s.ruleId === 'advance-expenses')).toBeUndefined();
  });

  it('aviso retención 7% caducando: dispara si yearsAsFreelance ∈ [2, 3]', () => {
    const input = { ...baseInput(), yearsAsFreelance: 3 };
    const out = suggestYearEndOptimizations(input);
    expect(out.find((s) => s.ruleId === 'freelance-retention-warning')).toBeTruthy();
  });

  it('aviso retención 7%: NO si lleva 5 años', () => {
    const out = suggestYearEndOptimizations(baseInput());
    expect(out.find((s) => s.ruleId === 'freelance-retention-warning')).toBeUndefined();
  });

  it('cargas familiares: dispara si hasDependents', () => {
    const input = { ...baseInput(), hasDependents: true };
    const out = suggestYearEndOptimizations(input);
    expect(out.find((s) => s.ruleId === 'dependents-deduction-review')).toBeTruthy();
  });

  it('ordena por ahorro descendente', () => {
    const out = suggestYearEndOptimizations(baseInput());
    for (let i = 0; i < out.length - 1; i++) {
      expect(out[i]!.estimatedSavingsEur).toBeGreaterThanOrEqual(out[i + 1]!.estimatedSavingsEur);
    }
  });

  it('cada sugerencia cita norma', () => {
    const out = suggestYearEndOptimizations(baseInput());
    for (const s of out) {
      expect(s.reference.length).toBeGreaterThan(5);
    }
  });

  it('cada sugerencia tiene deadline en formato YYYY-MM-DD', () => {
    const out = suggestYearEndOptimizations(baseInput());
    for (const s of out) {
      expect(s.deadline).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('buildYearEndSummary: 0 sugerencias → mensaje positivo', () => {
    const msg = buildYearEndSummary([]);
    expect(msg.toLowerCase()).toContain('optimizado');
  });

  it('buildYearEndSummary: con sugerencias → muestra total y días', () => {
    const out = suggestYearEndOptimizations(baseInput());
    const msg = buildYearEndSummary(out, new Date('2026-11-15'));
    expect(msg).toContain('46 días');
    expect(msg).toContain('€');
  });

  it('límite plan pensiones >=50 años (mismo límite tras reforma 2022)', () => {
    const input = { ...baseInput(), age: 55 };
    const out = suggestYearEndOptimizations(input);
    const pension = out.find((s) => s.ruleId === 'pension-plan');
    expect(pension).toBeTruthy();
  });
});
