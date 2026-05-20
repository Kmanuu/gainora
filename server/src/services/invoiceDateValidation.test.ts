import { describe, it, expect } from 'vitest';
import {
  validateIssueDate,
  validateDueDate,
  MAX_ISSUE_DAYS_BACK,
} from './invoiceDateValidation.js';

const fixedToday = new Date('2026-05-20T12:00:00Z');

function daysOffset(reference: Date, days: number): Date {
  return new Date(reference.getTime() + days * 86_400_000);
}

describe('validateIssueDate', () => {
  it('acepta la fecha de hoy', () => {
    const r = validateIssueDate(fixedToday, fixedToday);
    expect(r.ok).toBe(true);
  });

  it('acepta una fecha de ayer', () => {
    const r = validateIssueDate(daysOffset(fixedToday, -1), fixedToday);
    expect(r.ok).toBe(true);
  });

  it('acepta una fecha de hace 30 días', () => {
    const r = validateIssueDate(daysOffset(fixedToday, -30), fixedToday);
    expect(r.ok).toBe(true);
  });

  it(`acepta el límite exacto: hace ${MAX_ISSUE_DAYS_BACK} días`, () => {
    const r = validateIssueDate(daysOffset(fixedToday, -MAX_ISSUE_DAYS_BACK), fixedToday);
    expect(r.ok).toBe(true);
  });

  it('rechaza una fecha futura (mañana)', () => {
    const r = validateIssueDate(daysOffset(fixedToday, 1), fixedToday);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/no puede ser futura/i);
  });

  it('rechaza una fecha futura muy lejana (1 año)', () => {
    const r = validateIssueDate(daysOffset(fixedToday, 365), fixedToday);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/no puede ser futura/i);
  });

  it(`rechaza una fecha más antigua que ${MAX_ISSUE_DAYS_BACK} días`, () => {
    const r = validateIssueDate(daysOffset(fixedToday, -(MAX_ISSUE_DAYS_BACK + 1)), fixedToday);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/rectificativa/i);
  });

  it('rechaza una fecha NaN/inválida', () => {
    const r = validateIssueDate(new Date('not-a-date'), fixedToday);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/no es válida/i);
  });

  it('ignora la hora del día (acepta misma fecha aunque la hora sea futura)', () => {
    // Si "hoy" es las 12:00 y la issueDate es las 23:59 del mismo día,
    // debe considerarse válida porque comparamos por día, no por timestamp.
    const today = new Date('2026-05-20T12:00:00Z');
    const sameDateLater = new Date('2026-05-20T23:59:00Z');
    const r = validateIssueDate(sameDateLater, today);
    expect(r.ok).toBe(true);
  });
});

describe('validateDueDate', () => {
  const issueDate = new Date('2026-05-20T00:00:00Z');

  it('acepta null (factura sin vencimiento explícito)', () => {
    expect(validateDueDate(null, issueDate).ok).toBe(true);
  });

  it('acepta undefined', () => {
    expect(validateDueDate(undefined, issueDate).ok).toBe(true);
  });

  it('acepta una fecha posterior a la emisión', () => {
    const due = daysOffset(issueDate, 30);
    expect(validateDueDate(due, issueDate).ok).toBe(true);
  });

  it('acepta la misma fecha de emisión (vencimiento inmediato)', () => {
    expect(validateDueDate(issueDate, issueDate).ok).toBe(true);
  });

  it('rechaza una fecha anterior a la emisión', () => {
    const due = daysOffset(issueDate, -1);
    const r = validateDueDate(due, issueDate);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/anterior a la fecha de emisión/i);
  });

  it('rechaza una fecha de vencimiento absurdamente lejana (>10 años)', () => {
    const due = daysOffset(issueDate, 365 * 11);
    const r = validateDueDate(due, issueDate);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/lejana/i);
  });

  it('rechaza una fecha NaN/inválida', () => {
    const r = validateDueDate(new Date('not-a-date'), issueDate);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/no es válida/i);
  });
});
