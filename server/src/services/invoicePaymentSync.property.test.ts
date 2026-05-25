// ============================================================================
// invoicePaymentSync.property.test.ts — invariantes con fast-check
// ============================================================================
// PLAN_MARATON ola 10.1 — Marcus exige property-based sobre
// syncInvoicesForPayment para garantizar:
//   · PAID → updateMany ISSUED→PAID, filtrado por paymentId.
//   · NO PAID → updateMany PAID→ISSUED, filtrado por paymentId.
//   · NO se tocan facturas DRAFT ni VOIDED.
//   · El paymentId nunca se confunde entre invocaciones.
// ============================================================================

import { describe, it, expect, vi } from 'vitest';
import fc from 'fast-check';
import { syncInvoicesForPayment, type InvoiceSyncTx } from './invoicePaymentSync';

function makeMockTx(): {
  tx: InvoiceSyncTx;
  calls: Array<{
    where: { paymentId: string; status: 'ISSUED' | 'PAID' };
    data: { status: 'PAID' | 'ISSUED' };
  }>;
} {
  const calls: Array<{
    where: { paymentId: string; status: 'ISSUED' | 'PAID' };
    data: { status: 'PAID' | 'ISSUED' };
  }> = [];
  const tx: InvoiceSyncTx = {
    invoice: {
      updateMany: vi.fn(async (args) => {
        calls.push(args);
        return { count: 0 };
      }),
    },
  };
  return { tx, calls };
}

describe('syncInvoicesForPayment — property-based', () => {
  it('paymentId NUNCA se mezcla con otros — siempre se pasa tal cual', () => {
    fc.assert(
      fc.asyncProperty(fc.uuid(), async (pid) => {
        const { tx, calls } = makeMockTx();
        await syncInvoicesForPayment(tx, pid, 'PAID');
        expect(calls[0]!.where.paymentId).toBe(pid);
      }),
      { numRuns: 500 },
    );
  });

  it('PAID dispara ISSUED→PAID', () => {
    fc.assert(
      fc.asyncProperty(fc.uuid(), async (pid) => {
        const { tx, calls } = makeMockTx();
        await syncInvoicesForPayment(tx, pid, 'PAID');
        expect(calls[0]!.where.status).toBe('ISSUED');
        expect(calls[0]!.data.status).toBe('PAID');
      }),
      { numRuns: 500 },
    );
  });

  it('PENDING/PARTIAL disparan PAID→ISSUED (rollback)', () => {
    fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.constantFrom('PENDING' as const, 'PARTIAL' as const),
        async (pid, status) => {
          const { tx, calls } = makeMockTx();
          await syncInvoicesForPayment(tx, pid, status);
          expect(calls[0]!.where.status).toBe('PAID');
          expect(calls[0]!.data.status).toBe('ISSUED');
        },
      ),
      { numRuns: 500 },
    );
  });

  it('NUNCA toca status DRAFT o VOIDED (solo filtra ISSUED o PAID)', () => {
    fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        fc.constantFrom('PENDING' as const, 'PARTIAL' as const, 'PAID' as const),
        async (pid, status) => {
          const { tx, calls } = makeMockTx();
          await syncInvoicesForPayment(tx, pid, status);
          // Siempre 1 sola updateMany — no se ejecutan operaciones
          // adicionales que pudieran tocar DRAFT/VOIDED.
          expect(calls).toHaveLength(1);
          expect(['ISSUED', 'PAID']).toContain(calls[0]!.where.status);
        },
      ),
      { numRuns: 1000 },
    );
  });

  it('mismo paymentId en 2 invocaciones consecutivas — segunda no contamina', () => {
    fc.assert(
      fc.asyncProperty(fc.uuid(), fc.uuid(), async (pid1, pid2) => {
        const { tx, calls } = makeMockTx();
        await syncInvoicesForPayment(tx, pid1, 'PAID');
        await syncInvoicesForPayment(tx, pid2, 'PENDING');
        expect(calls[0]!.where.paymentId).toBe(pid1);
        expect(calls[1]!.where.paymentId).toBe(pid2);
      }),
      { numRuns: 500 },
    );
  });
});
