import { describe, it, expect } from 'vitest';
import { recommendIssueDate } from './dueDateScheduler.js';

describe('recommendIssueDate', () => {
  it('devuelve fecha dentro de la ventana', () => {
    const r = recommendIssueDate({
      today: '2026-05-25', // lunes
      paymentTermsDays: 30,
      currentBalance: 5000,
      minimumBalance: 1000,
      invoiceAmount: 1000,
    });
    expect(r.bestIssueDate >= '2026-05-25').toBe(true);
    expect(r.bestIssueDate <= '2026-06-08').toBe(true);
  });

  it('evita fin de semana en best', () => {
    const r = recommendIssueDate({
      today: '2026-05-23', // sábado
      paymentTermsDays: 30,
      currentBalance: 5000,
      minimumBalance: 1000,
      invoiceAmount: 1000,
    });
    const dow = new Date(r.bestIssueDate + 'T00:00:00Z').getUTCDay();
    expect([1, 2, 3, 4, 5]).toContain(dow); // L-V
  });

  it('top alternatives ordenadas por score', () => {
    const r = recommendIssueDate({
      today: '2026-05-25',
      paymentTermsDays: 30,
      currentBalance: 5000,
      minimumBalance: 1000,
      invoiceAmount: 1000,
    });
    expect(r.alternatives).toHaveLength(3);
    for (let i = 1; i < r.alternatives.length; i++) {
      expect(r.alternatives[i - 1]!.score >= r.alternatives[i]!.score).toBe(true);
    }
  });

  it('saldo crítico prioriza cobro temprano', () => {
    const r = recommendIssueDate({
      today: '2026-05-25',
      paymentTermsDays: 30,
      currentBalance: 1100,
      minimumBalance: 1000,
      invoiceAmount: 5000,
    });
    expect(r.alternatives[0]!.pros.some((p) => p.includes('mínimo'))).toBe(true);
  });

  it('estimatedPaymentDate calcula', () => {
    const r = recommendIssueDate({
      today: '2026-05-25',
      paymentTermsDays: 30,
      currentBalance: 5000,
      minimumBalance: 1000,
      invoiceAmount: 1000,
    });
    const issueDate = new Date(r.bestIssueDate + 'T00:00:00Z');
    const paymentDate = new Date(r.estimatedPaymentDate + 'T00:00:00Z');
    expect(paymentDate.getTime()).toBeGreaterThan(issueDate.getTime());
  });

  it('clientPaymentDayOfMonth ajusta fecha cobro', () => {
    const r = recommendIssueDate({
      today: '2026-05-25',
      paymentTermsDays: 30,
      clientPaymentDayOfMonth: 5,
      currentBalance: 5000,
      minimumBalance: 1000,
      invoiceAmount: 1000,
    });
    const dayNum = parseInt(r.estimatedPaymentDate.slice(8, 10), 10);
    expect(dayNum).toBe(5);
  });

  it('windowDays configurable', () => {
    const r = recommendIssueDate({
      today: '2026-05-25',
      paymentTermsDays: 30,
      currentBalance: 5000,
      minimumBalance: 1000,
      invoiceAmount: 1000,
      windowDays: 3,
    });
    expect(r.bestIssueDate <= '2026-05-28').toBe(true);
  });

  it('penaliza fin de trimestre', () => {
    const r = recommendIssueDate({
      today: '2026-06-25',
      paymentTermsDays: 30,
      currentBalance: 5000,
      minimumBalance: 1000,
      invoiceAmount: 1000,
    });
    // Best no debe ser 26, 27, 28 de junio (todos finQ)
    const bestDay = parseInt(r.bestIssueDate.slice(8, 10), 10);
    const bestMonth = parseInt(r.bestIssueDate.slice(5, 7), 10);
    if (bestMonth === 6) {
      expect(bestDay).toBeLessThan(25);
    }
  });

  it('reason no vacía', () => {
    const r = recommendIssueDate({
      today: '2026-05-25',
      paymentTermsDays: 30,
      currentBalance: 5000,
      minimumBalance: 1000,
      invoiceAmount: 1000,
    });
    expect(r.reason.length).toBeGreaterThan(5);
  });
});
