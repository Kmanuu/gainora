/**
 * Cliente transaccional de Prisma reducido a lo que el helper necesita.
 * Se tipa estructuralmente para evitar acoplar el helper al export concreto
 * de Prisma (que cambia entre versiones) y permitir mocks triviales en tests.
 */
export interface InvoiceSyncTx {
  invoice: {
    updateMany(args: {
      where: { paymentId: string; status: 'ISSUED' | 'PAID' };
      data: { status: 'PAID' | 'ISSUED' };
    }): Promise<{ count: number }>;
  };
}

/**
 * Sincroniza el estado de las facturas asociadas a un Payment con el estado
 * actual del propio Payment.
 *
 * Reglas:
 * - Payment.status === 'PAID'   → todas las Invoices ISSUED con ese paymentId pasan a PAID.
 * - Payment.status !== 'PAID'   → todas las Invoices PAID con ese paymentId vuelven a ISSUED
 *                                  (caso típico: se elimina o reduce una transacción y el pago
 *                                   deja de estar saldado).
 * - Invoices DRAFT o VOIDED no se tocan jamás (no aplicable o anulada).
 *
 * Debe ejecutarse SIEMPRE dentro de la misma `prisma.$transaction` que actualiza
 * el Payment, para garantizar atomicidad. Devuelve el número de invoices afectadas.
 */
export async function syncInvoicesForPayment(
  tx: InvoiceSyncTx,
  paymentId: string,
  paymentStatus: 'PENDING' | 'PARTIAL' | 'PAID',
): Promise<number> {
  if (paymentStatus === 'PAID') {
    const result = await tx.invoice.updateMany({
      where: { paymentId, status: 'ISSUED' },
      data: { status: 'PAID' },
    });
    return result.count;
  }

  const result = await tx.invoice.updateMany({
    where: { paymentId, status: 'PAID' },
    data: { status: 'ISSUED' },
  });
  return result.count;
}
