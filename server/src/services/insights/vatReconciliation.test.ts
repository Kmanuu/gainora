import { describe, it, expect } from 'vitest';
import {
  reconcileVat,
  type ReconciliationLibroEntry,
  type Reported303,
} from './vatReconciliation.js';

const libro: ReconciliationLibroEntry[] = [
  { date: '2026-01-15', kind: 'REPERCUTIDO', vatRate: 21, base: 1000, vatAmount: 210 },
  { date: '2026-02-15', kind: 'REPERCUTIDO', vatRate: 21, base: 2000, vatAmount: 420 },
  { date: '2026-02-20', kind: 'REPERCUTIDO', vatRate: 10, base: 500, vatAmount: 50 },
  { date: '2026-03-10', kind: 'SOPORTADO', vatRate: 21, base: 500, vatAmount: 105 },
];

const reportedExact: Reported303 = {
  quarter: 1,
  year: 2026,
  vatCharged: {
    rate21: { base: 3000, quota: 630 },
    rate10: { base: 500, quota: 50 },
    rate4: { base: 0, quota: 0 },
  },
  vatPaid: { base: 500, quota: 105 },
};

describe('reconcileVat', () => {
  it('coincide → ok true, sin issues', () => {
    const r = reconcileVat(libro, reportedExact);
    expect(r.ok).toBe(true);
    expect(r.issues).toHaveLength(0);
    expect(r.humanMessage).toContain('coincide');
  });

  it('IVA 21% mal declarado → issue', () => {
    const reported: Reported303 = {
      ...reportedExact,
      vatCharged: { ...reportedExact.vatCharged, rate21: { base: 2500, quota: 525 } },
    };
    const r = reconcileVat(libro, reported);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.reference === '303.01')).toBe(true);
  });

  it('issues llevan delta correcto', () => {
    const reported: Reported303 = {
      ...reportedExact,
      vatCharged: { ...reportedExact.vatCharged, rate21: { base: 3500, quota: 735 } },
    };
    const r = reconcileVat(libro, reported);
    const issue = r.issues.find((i) => i.reference === '303.01');
    expect(issue?.delta).toBe(500);
  });

  it('tolerancia 0.5€ para redondeos', () => {
    const reported: Reported303 = {
      ...reportedExact,
      vatCharged: { ...reportedExact.vatCharged, rate21: { base: 3000.3, quota: 629.6 } },
    };
    const r = reconcileVat(libro, reported);
    expect(r.ok).toBe(true);
  });

  it('IVA soportado mal declarado', () => {
    const reported = { ...reportedExact, vatPaid: { base: 1000, quota: 210 } };
    const r = reconcileVat(libro, reported);
    expect(r.issues.some((i) => i.reference === '303.28' || i.reference === '303.29')).toBe(true);
  });

  it('summary refleja sumas desde libro', () => {
    const r = reconcileVat(libro, reportedExact);
    expect(r.summary.bookCharged21.base).toBe(3000);
    expect(r.summary.bookCharged10.base).toBe(500);
    expect(r.summary.bookPaid.quota).toBe(105);
  });

  it('asientos fuera del trimestre no se cuentan', () => {
    const libroExt = [
      ...libro,
      {
        date: '2026-04-15',
        kind: 'REPERCUTIDO',
        vatRate: 21,
        base: 9999,
        vatAmount: 2100,
      } as ReconciliationLibroEntry,
    ];
    const r = reconcileVat(libroExt, reportedExact);
    expect(r.ok).toBe(true); // Q1 sigue cuadrando
  });

  it('humanMessage menciona rectificativa', () => {
    const reported: Reported303 = {
      ...reportedExact,
      vatCharged: { ...reportedExact.vatCharged, rate21: { base: 100, quota: 21 } },
    };
    const r = reconcileVat(libro, reported);
    expect(r.humanMessage).toContain('rectificativa');
  });
});
