// ============================================================================
// tenantContextBuilder.ts — Construye el contexto dinámico del tenant para la IA
// ============================================================================
// Lee de la BD los datos relevantes del tenant y los transforma en el objeto
// TenantAiContext que buildAssistantSystem espera para personalizar el system
// prompt del chat.
//
// Degradación graciosa: si la BD falla, devuelve contexto vacío para no
// romper el chat.
// ============================================================================

import prisma from '../../lib/prisma.js';
import { getFiscalDeadlines } from '../fiscalCalendar.js';
import type { TenantAiContext } from './promptBuilder.js';

const Q_LABEL: Record<number, string> = {
  1: '1T (enero-marzo)',
  2: '2T (abril-junio)',
  3: '3T (julio-septiembre)',
  4: '4T (octubre-diciembre)',
};

function currentQuarter(d: Date): { q: number; year: number; start: Date; end: Date } {
  const m = d.getMonth();
  const q = Math.floor(m / 3) + 1;
  const year = d.getFullYear();
  const start = new Date(year, (q - 1) * 3, 1);
  const end = new Date(year, q * 3, 0);
  return { q, year, start, end };
}

export async function buildTenantAiContext(
  tenantId: string,
  userId?: string,
): Promise<TenantAiContext> {
  try {
    const now = new Date();
    const { q, year, start: qStart, end: qEnd } = currentQuarter(now);

    const [
      tenant,
      user,
      draftInvoiceCount,
      issuedInvoiceSummary,
      pendingPaymentSummary,
      overdueCount,
      clientCount,
      qRevenue,
    ] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true, taxId: true, plan: true, taxCriterion: true, settings: true },
      }),

      userId
        ? prisma.user.findUnique({
            where: { id: userId },
            select: { fullName: true },
          })
        : Promise.resolve(null),

      prisma.invoice.count({
        where: { tenantId, status: 'DRAFT' },
      }),

      prisma.invoice.aggregate({
        where: { tenantId, status: 'ISSUED' },
        _count: { id: true },
        _sum: { totalGross: true },
      }),

      prisma.payment.aggregate({
        where: { tenantId, status: { in: ['PENDING', 'PARTIAL'] } },
        _count: { id: true },
        _sum: { amountDue: true, amountPaid: true },
      }),

      prisma.payment.count({
        where: {
          tenantId,
          status: { in: ['PENDING', 'PARTIAL'] },
          periodEnd: { lt: now },
        },
      }),

      prisma.client.count({
        where: { tenantId, isDemo: false },
      }),

      // Ingresos del trimestre en curso
      prisma.invoice.aggregate({
        where: {
          tenantId,
          status: { in: ['ISSUED', 'PAID'] },
          issueDate: { gte: qStart, lte: qEnd },
        },
        _sum: { totalGross: true },
      }),
    ]);

    if (!tenant) return {};

    const settings = (tenant.settings ?? {}) as Record<string, unknown>;
    const irpfRate =
      typeof settings['irpfRate'] === 'number' ? (settings['irpfRate'] as number) : undefined;

    const pendingCount = pendingPaymentSummary._count?.id ?? 0;
    const pendingAmountDue = Number(pendingPaymentSummary._sum?.amountDue ?? 0);
    const pendingAmountPaid = Number(pendingPaymentSummary._sum?.amountPaid ?? 0);
    const pendingAmount = Math.max(0, pendingAmountDue - pendingAmountPaid);

    const qTotal = Number(qRevenue._sum?.totalGross ?? 0);
    const mrrEstimate = qTotal / 3;

    // Próximas obligaciones fiscales (próximos 30 días)
    const deadlines = getFiscalDeadlines(year);
    const upcomingDeadlines = deadlines
      .filter((d) => {
        const diff = d.date.getTime() - now.getTime();
        return diff > 0 && diff < 30 * 24 * 60 * 60 * 1000;
      })
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, 3)
      .map((d) => {
        const days = Math.ceil((d.date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        return `${d.label} — plazo en ${days} día(s) (${d.date.toLocaleDateString('es-ES')})`;
      });

    // Alertas activas
    const alerts: string[] = [];
    if (overdueCount > 0) {
      alerts.push(`${overdueCount} cobro(s) vencido(s) sin pagar — revisa \`/cobros\``);
    }
    if (draftInvoiceCount > 3) {
      alerts.push(`${draftInvoiceCount} facturas en borrador sin emitir`);
    }
    const firstDeadline = upcomingDeadlines[0];
    if (firstDeadline) {
      const match = firstDeadline.match(/(\d+) día/);
      if (match && parseInt(match[1]) <= 5) {
        alerts.push(`Obligación fiscal inminente: ${firstDeadline}`);
      }
    }

    return {
      userName: user?.fullName,
      tenantName: tenant.name,
      taxId: tenant.taxId ?? undefined,
      plan: tenant.plan,
      taxCriterion: tenant.taxCriterion as 'ACCRUAL' | 'CASH',
      irpfRate,
      activeClients: clientCount,
      mrr: mrrEstimate,
      pendingPaymentsCount: pendingCount,
      pendingPaymentsAmount: pendingAmount,
      overduePaymentsCount: overdueCount,
      currentQLabel: `${Q_LABEL[q]} ${year}`,
      draftInvoicesCount: draftInvoiceCount,
      issuedUnpaidInvoicesCount: issuedInvoiceSummary._count?.id ?? 0,
      alerts,
      fiscalCalendarUpcoming: upcomingDeadlines,
    };
  } catch {
    return {};
  }
}
