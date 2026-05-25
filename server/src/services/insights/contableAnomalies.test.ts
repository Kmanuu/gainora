import { describe, it, expect } from 'vitest';
import { detectAnomalies, type AnomaliesInput, type Transaction } from './contableAnomalies';

function tx(
  id: string,
  kind: 'INCOME' | 'EXPENSE',
  amount: number,
  date: string,
  extra: Partial<Transaction> = {},
): Transaction {
  return { id, kind, amount, date, ...extra };
}

describe('detectAnomalies', () => {
  it('vacío → ninguna anomalía', () => {
    expect(detectAnomalies({ transactions: [] })).toEqual([]);
  });

  it('historial muy corto: no dispara reglas estadísticas', () => {
    const transactions = [
      tx('1', 'INCOME', 1000, '2026-01-01'),
      tx('2', 'INCOME', 1000, '2026-02-01'),
    ];
    const result = detectAnomalies({ transactions });
    expect(result.every((a) => !a.kind.includes('income'))).toBe(true);
  });

  it('income drop: mes muy por debajo de la media', () => {
    const transactions = [
      tx('1', 'INCOME', 4800, '2026-01-15'),
      tx('2', 'INCOME', 5200, '2026-02-15'),
      tx('3', 'INCOME', 4900, '2026-03-15'),
      tx('4', 'INCOME', 5100, '2026-04-15'),
      tx('5', 'INCOME', 800, '2026-05-15'),
    ];
    const out = detectAnomalies({ transactions });
    expect(out.some((a) => a.kind === 'income-drop')).toBe(true);
  });

  it('income spike: mes excepcional', () => {
    const transactions = [
      tx('1', 'INCOME', 3000, '2026-01-15'),
      tx('2', 'INCOME', 3000, '2026-02-15'),
      tx('3', 'INCOME', 3100, '2026-03-15'),
      tx('4', 'INCOME', 3000, '2026-04-15'),
      tx('5', 'INCOME', 12000, '2026-05-15'),
    ];
    const out = detectAnomalies({ transactions });
    expect(out.some((a) => a.kind === 'income-spike')).toBe(true);
  });

  it('expense spike: gastos muy altos un mes', () => {
    const transactions = [
      tx('1', 'EXPENSE', 450, '2026-01-10'),
      tx('2', 'EXPENSE', 520, '2026-02-10'),
      tx('3', 'EXPENSE', 480, '2026-03-10'),
      tx('4', 'EXPENSE', 510, '2026-04-10'),
      tx('5', 'EXPENSE', 4000, '2026-05-10'),
    ];
    const out = detectAnomalies({ transactions });
    expect(out.some((a) => a.kind === 'expense-spike')).toBe(true);
  });

  it('nuevo proveedor con importe alto', () => {
    const transactions = [
      tx('1', 'EXPENSE', 3500, '2026-05-01', {
        partyId: 'newvendor-X',
        partyName: 'Proveedor X',
      }),
    ];
    const out = detectAnomalies({ transactions });
    expect(out.some((a) => a.kind === 'new-vendor-high-amount')).toBe(true);
  });

  it('nuevo proveedor con importe bajo NO dispara', () => {
    const transactions = [tx('1', 'EXPENSE', 100, '2026-05-01', { partyId: 'x', partyName: 'X' })];
    const out = detectAnomalies({ transactions });
    expect(out.some((a) => a.kind === 'new-vendor-high-amount')).toBe(false);
  });

  it('factura emitida tarde de noche', () => {
    const transactions = [
      tx('A0042', 'INCOME', 1000, '2026-05-01', {
        createdAtIso: '2026-05-01T23:59:00Z',
      }),
    ];
    const out = detectAnomalies({ transactions });
    expect(out.some((a) => a.kind === 'late-night-invoice')).toBe(true);
  });

  it('duplicado sospechoso: mismo importe + proveedor + en 7 días', () => {
    const transactions = [
      tx('1', 'EXPENSE', 250, '2026-05-01', { partyId: 'movistar', partyName: 'Movistar' }),
      tx('2', 'EXPENSE', 250, '2026-05-03', { partyId: 'movistar', partyName: 'Movistar' }),
    ];
    const out = detectAnomalies({ transactions });
    expect(out.some((a) => a.kind === 'duplicate-suspicion')).toBe(true);
  });

  it('mismo importe pero >7 días no es duplicado', () => {
    const transactions = [
      tx('1', 'EXPENSE', 250, '2026-05-01', { partyId: 'movistar', partyName: 'Movistar' }),
      tx('2', 'EXPENSE', 250, '2026-06-01', { partyId: 'movistar', partyName: 'Movistar' }),
    ];
    const out = detectAnomalies({ transactions });
    expect(out.some((a) => a.kind === 'duplicate-suspicion')).toBe(false);
  });

  it('cliente recurrente que deja de facturar', () => {
    const transactions = [
      tx('1', 'INCOME', 1000, '2026-01-15', { partyId: 'cli-A', partyName: 'Pedro' }),
      tx('2', 'INCOME', 1000, '2026-02-15', { partyId: 'cli-A', partyName: 'Pedro' }),
      tx('3', 'INCOME', 1000, '2026-03-15', { partyId: 'cli-A', partyName: 'Pedro' }),
    ];
    const out = detectAnomalies({
      transactions,
      referenceDate: new Date('2026-05-25'),
    });
    expect(out.some((a) => a.kind === 'frequency-change-client')).toBe(true);
  });

  it('cliente que vuelve a facturar en 30 días no dispara silencio', () => {
    const transactions = [
      tx('1', 'INCOME', 1000, '2026-01-15', { partyId: 'cli-A', partyName: 'A' }),
      tx('2', 'INCOME', 1000, '2026-02-15', { partyId: 'cli-A', partyName: 'A' }),
      tx('3', 'INCOME', 1000, '2026-05-01', { partyId: 'cli-A', partyName: 'A' }),
    ];
    const out = detectAnomalies({
      transactions,
      referenceDate: new Date('2026-05-25'),
    });
    expect(out.some((a) => a.kind === 'frequency-change-client')).toBe(false);
  });

  it('categoría outlier: mismo proveedor con cat distinta a la habitual', () => {
    const transactions = [
      tx('1', 'EXPENSE', 200, '2026-01-01', {
        partyId: 'p1',
        partyName: 'P1',
        category: 'SUMINISTROS',
      }),
      tx('2', 'EXPENSE', 200, '2026-02-01', {
        partyId: 'p1',
        partyName: 'P1',
        category: 'SUMINISTROS',
      }),
      tx('3', 'EXPENSE', 200, '2026-03-01', {
        partyId: 'p1',
        partyName: 'P1',
        category: 'SUMINISTROS',
      }),
      tx('4', 'EXPENSE', 200, '2026-04-01', {
        partyId: 'p1',
        partyName: 'P1',
        category: 'COMIDA',
      }),
    ];
    const out = detectAnomalies({ transactions });
    expect(out.some((a) => a.kind === 'category-outlier')).toBe(true);
  });

  it('dedupKey es estable por anomalía', () => {
    const transactions = [
      tx('A0042', 'INCOME', 1000, '2026-05-01', {
        createdAtIso: '2026-05-01T23:59:00Z',
      }),
    ];
    const out1 = detectAnomalies({ transactions });
    const out2 = detectAnomalies({ transactions });
    expect(out1[0]!.dedupKey).toBe(out2[0]!.dedupKey);
  });

  it('máximo 5 anomalías visibles a la vez', () => {
    const transactions: Transaction[] = [];
    for (let i = 0; i < 10; i++) {
      transactions.push(
        tx(`new-${i}`, 'EXPENSE', 3000, `2026-05-${String(i + 1).padStart(2, '0')}`, {
          partyId: `v-${i}`,
          partyName: `V${i}`,
        }),
      );
    }
    const out = detectAnomalies({ transactions });
    expect(out.length).toBeLessThanOrEqual(5);
  });

  it('ordena por severidad: critical → warning → info', () => {
    const transactions = [
      tx('A0042', 'INCOME', 1000, '2026-05-01', {
        createdAtIso: '2026-05-01T23:59:00Z',
      }),
      tx('e1', 'EXPENSE', 4000, '2026-05-01', { partyId: 'newv', partyName: 'X' }),
    ];
    const out = detectAnomalies({ transactions });
    const order: Record<string, number> = { critical: 0, warning: 1, info: 2 };
    for (let i = 0; i < out.length - 1; i++) {
      expect(order[out[i]!.severity]).toBeLessThanOrEqual(order[out[i + 1]!.severity]!);
    }
  });
});
