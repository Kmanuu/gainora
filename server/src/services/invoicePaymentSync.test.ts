import { describe, it, expect, vi } from 'vitest';
import { syncInvoicesForPayment } from './invoicePaymentSync.js';

/**
 * Mock mínimo de Prisma.TransactionClient: solo expone tx.invoice.updateMany,
 * que es lo único que el helper toca.
 */
function mockTx(updateManyResult = { count: 0 }) {
  const updateMany = vi.fn().mockResolvedValue(updateManyResult);
  return {
    tx: { invoice: { updateMany } } as never,
    updateMany,
  };
}

describe('syncInvoicesForPayment', () => {
  it('cuando el pago pasa a PAID, marca como PAID todas las invoices ISSUED de ese pago', async () => {
    const { tx, updateMany } = mockTx({ count: 2 });

    const affected = await syncInvoicesForPayment(tx, 'payment-uuid-1', 'PAID');

    expect(affected).toBe(2);
    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(updateMany).toHaveBeenCalledWith({
      where: { paymentId: 'payment-uuid-1', status: 'ISSUED' },
      data: { status: 'PAID' },
    });
  });

  it('cuando el pago vuelve a PARTIAL, revierte invoices PAID a ISSUED', async () => {
    const { tx, updateMany } = mockTx({ count: 1 });

    const affected = await syncInvoicesForPayment(tx, 'payment-uuid-2', 'PARTIAL');

    expect(affected).toBe(1);
    expect(updateMany).toHaveBeenCalledWith({
      where: { paymentId: 'payment-uuid-2', status: 'PAID' },
      data: { status: 'ISSUED' },
    });
  });

  it('cuando el pago vuelve a PENDING, revierte invoices PAID a ISSUED', async () => {
    const { tx, updateMany } = mockTx({ count: 3 });

    const affected = await syncInvoicesForPayment(tx, 'payment-uuid-3', 'PENDING');

    expect(affected).toBe(3);
    expect(updateMany).toHaveBeenCalledWith({
      where: { paymentId: 'payment-uuid-3', status: 'PAID' },
      data: { status: 'ISSUED' },
    });
  });

  it('NUNCA toca invoices DRAFT o VOIDED (filtro explícito por status)', async () => {
    const { tx, updateMany } = mockTx({ count: 0 });

    await syncInvoicesForPayment(tx, 'payment-uuid-4', 'PAID');

    // El where SIEMPRE incluye status. Garantiza que DRAFT/VOIDED no se afectan.
    const callArgs = updateMany.mock.calls[0]![0];
    expect(callArgs.where).toHaveProperty('status');
    expect(callArgs.where.status).not.toBe('DRAFT');
    expect(callArgs.where.status).not.toBe('VOIDED');
  });

  it('devuelve 0 cuando no hay invoices afectadas (caso normal en muchos cobros)', async () => {
    const { tx } = mockTx({ count: 0 });

    const affected = await syncInvoicesForPayment(tx, 'payment-uuid-5', 'PAID');

    expect(affected).toBe(0);
  });
});
