// ============================================================================
// aiProactiveAlerts.ts — Alertas IA proactivas, persistentes y accionables
// ============================================================================

import prisma from '../../lib/prisma.js';
import { complete } from './provider.js';
import { getFiscalDeadlines } from '../fiscalCalendar.js';

export type AlertSeverity = 'critical' | 'warning' | 'info';
export type AlertModule =
  | 'dashboard'
  | 'facturas'
  | 'cobros'
  | 'clientes'
  | 'gastos'
  | 'informes'
  | 'global';

export interface ProactiveAlert {
  id: string;
  severity: AlertSeverity;
  module: AlertModule;
  title: string;
  body: string;
  actionRoute: string | null;
  actionLabel: string | null;
  generatedAt: Date;
  expiresAt: Date;
}

export interface ProactiveAlertsResult {
  alerts: ProactiveAlert[];
  generatedAt: Date;
  isMock: boolean;
}

export async function getProactiveAlerts(tenantId: string): Promise<ProactiveAlertsResult> {
  const now = new Date();

  try {
    const [
      overduePayments,
      staleDraftCount,
      oldestStaleDraft,
      euClientsWithoutTaxId,
      approachingClients,
      noVarCostsThisMonth,
    ] = await Promise.all([
      // Cobros vencidos con más de 15 días
      prisma.payment.findMany({
        where: {
          tenantId,
          status: { in: ['PENDING', 'PARTIAL'] },
          periodEnd: { lt: new Date(now.getTime() - 15 * 86400000) },
        },
        select: { id: true, amountDue: true, amountPaid: true, periodEnd: true },
        take: 10,
      }),

      // Facturas en borrador hace más de 14 días
      prisma.invoice.count({
        where: {
          tenantId,
          status: 'DRAFT',
          createdAt: { lt: new Date(now.getTime() - 14 * 86400000) },
        },
      }),

      // La factura borrador más antigua
      prisma.invoice.findFirst({
        where: {
          tenantId,
          status: 'DRAFT',
          createdAt: { lt: new Date(now.getTime() - 14 * 86400000) },
        },
        orderBy: { createdAt: 'asc' },
        select: {
          createdAt: true,
          client: { select: { name: true } },
        },
      }),

      // Clientes UE sin NIF (taxId null) — probable falta de validación VIES
      prisma.client.count({
        where: {
          tenantId,
          taxRegime: 'EU_INTRA',
          taxId: null,
          isDemo: false,
        },
      }),

      // Clientes que acumulan >2500€ este año (approaching 347)
      prisma.invoice.groupBy({
        by: ['clientId'],
        where: {
          tenantId,
          status: { in: ['ISSUED', 'PAID'] },
          issueDate: { gte: new Date(now.getFullYear(), 0, 1), lte: now },
        },
        _sum: { totalGross: true },
        having: { totalGross: { _sum: { gt: 2500 } } },
      }),

      // Sin gastos variables este mes
      prisma.variableCost.count({
        where: {
          tenantId,
          date: { gte: new Date(now.getFullYear(), now.getMonth(), 1) },
        },
      }),
    ]);

    const alerts: ProactiveAlert[] = [];

    // ---- Cobros vencidos graves (>15 días) ----------------------------------
    if (overduePayments.length > 0) {
      const totalOverdue = overduePayments.reduce(
        (s, p) => s + Number(p.amountDue) - Number(p.amountPaid),
        0,
      );
      const oldest = [...overduePayments].sort(
        (a, b) => a.periodEnd.getTime() - b.periodEnd.getTime(),
      )[0];
      const daysOld = Math.floor((now.getTime() - oldest.periodEnd.getTime()) / 86400000);

      alerts.push({
        id: `overdue-${overduePayments.length}-${Math.floor(totalOverdue)}`,
        severity: daysOld > 45 ? 'critical' : 'warning',
        module: 'cobros',
        title: `${overduePayments.length} cobro(s) vencido(s) — ${fmtCur(totalOverdue)} sin cobrar`,
        body:
          `El cobro más antiguo lleva **${daysOld} días** vencido. ` +
          (daysOld > 45
            ? 'Con más de 45 días, puedes plantearte emitir una factura rectificativa por crédito incobrable (Art. 80 LIVA) y recuperar el IVA.'
            : 'Envía un recordatorio ahora — cuanto más tiempo pasa, más difícil es cobrar.'),
        actionRoute: '/cobros',
        actionLabel: 'Ver cobros vencidos',
        generatedAt: now,
        expiresAt: new Date(now.getTime() + 24 * 3600000),
      });
    }

    // ---- Borradores estancados ----------------------------------------------
    if (staleDraftCount > 0 && oldestStaleDraft) {
      const daysStale = Math.floor(
        (now.getTime() - oldestStaleDraft.createdAt.getTime()) / 86400000,
      );
      const clientName = oldestStaleDraft.client?.name;
      alerts.push({
        id: `stale-drafts-${staleDraftCount}`,
        severity: daysStale > 30 ? 'warning' : 'info',
        module: 'facturas',
        title: `${staleDraftCount} factura(s) en borrador hace más de 14 días`,
        body:
          `La más antigua${clientName ? ` para **${clientName}**` : ''} lleva **${daysStale} días** en borrador. ` +
          'Una factura sin emitir no cuenta en el IVA del trimestre — si el servicio ya se prestó, emítela.',
        actionRoute: '/facturas',
        actionLabel: 'Revisar borradores',
        generatedAt: now,
        expiresAt: new Date(now.getTime() + 48 * 3600000),
      });
    }

    // ---- Clientes UE sin NIF -------------------------------------------------
    if (euClientsWithoutTaxId > 0) {
      alerts.push({
        id: `eu-clients-no-taxid-${euClientsWithoutTaxId}`,
        severity: 'warning',
        module: 'clientes',
        title: `${euClientsWithoutTaxId} cliente(s) UE sin NIF intracomunitario`,
        body:
          `Sin NIF intracomunitario válido (VIES), **no puedes aplicar IVA 0%** a esas facturas. ` +
          'Si ya emitiste facturas con IVA 0%, estás en riesgo de sanción (Art. 25 LIVA). Valida los NIFs antes de emitir.',
        actionRoute: '/clientes',
        actionLabel: 'Revisar clientes UE',
        generatedAt: now,
        expiresAt: new Date(now.getTime() + 7 * 24 * 3600000),
      });
    }

    // ---- Clientes próximos al umbral 347 ------------------------------------
    const near347 = approachingClients.filter(
      (c) => Number(c._sum?.totalGross ?? 0) > 2500 && Number(c._sum?.totalGross ?? 0) <= 3005.06,
    );
    if (near347.length > 0) {
      // Fetch client names for display
      const clientIds = near347.slice(0, 3).map((c) => c.clientId);
      const clientNames = await prisma.client.findMany({
        where: { id: { in: clientIds } },
        select: { id: true, name: true },
      });
      const nameMap = new Map(clientNames.map((c) => [c.id, c.name]));
      const names = near347
        .slice(0, 2)
        .map((c) => nameMap.get(c.clientId) ?? 'cliente')
        .join(', ');

      alerts.push({
        id: `347-approaching-${near347.length}`,
        severity: 'info',
        module: 'clientes',
        title: `${near347.length} cliente(s) cerca del umbral del Modelo 347`,
        body:
          `**${names}** acumula${near347.length > 1 ? 'n' : ''} entre 2.500 € y 3.005,06 € este año. ` +
          'Si superas ese umbral, debes declarar la operación en el 347 (presentación en febrero). Gainora lo monitoriza.',
        actionRoute: '/informes/347',
        actionLabel: 'Ver Modelo 347',
        generatedAt: now,
        expiresAt: new Date(now.getTime() + 7 * 24 * 3600000),
      });
    }

    // ---- Plazos fiscales urgentes (<= 7 días) --------------------------------
    const deadlines = getFiscalDeadlines(now.getFullYear());
    const urgentDeadlines = deadlines.filter((d) => {
      const diff = d.date.getTime() - now.getTime();
      return diff > 0 && diff <= 7 * 86400000;
    });

    for (const deadline of urgentDeadlines.slice(0, 2)) {
      const days = Math.ceil((deadline.date.getTime() - now.getTime()) / 86400000);
      const modelNum = deadline.model.replace('MOD_', '');
      alerts.push({
        id: `fiscal-deadline-${deadline.model}-${deadline.fiscalYear}-${deadline.quarter ?? 0}`,
        severity: days <= 3 ? 'critical' : 'warning',
        module: 'informes',
        title: `${deadline.label} — plazo en ${days} día(s)`,
        body:
          `El plazo de presentación del **${deadline.label}** vence el **${deadline.date.toLocaleDateString('es-ES')}**. ` +
          (days <= 3
            ? 'Accede ahora al preformulario y presenta sin demora para evitar recargos.'
            : 'Revisa los datos del periodo y prepara la presentación.'),
        actionRoute: `/informes/${modelNum.toLowerCase()}`,
        actionLabel: 'Ver preformulario',
        generatedAt: now,
        expiresAt: deadline.date,
      });
    }

    // ---- Posible omisión de gastos (mes sin gastos variables) ---------------
    const dayOfMonth = now.getDate();
    if (dayOfMonth > 10 && noVarCostsThisMonth === 0) {
      alerts.push({
        id: `no-var-costs-${now.getFullYear()}-${now.getMonth()}`,
        severity: 'info',
        module: 'gastos',
        title: 'Sin gastos variables registrados este mes',
        body:
          `Llevas ${dayOfMonth} días de mes sin registrar ningún gasto variable. ` +
          'Recuerda que los gastos sin registrar antes del cierre del trimestre no son deducibles. Revisa facturas de proveedores, software, etc.',
        actionRoute: '/gastos/variables',
        actionLabel: 'Registrar gastos',
        generatedAt: now,
        expiresAt: new Date(now.getFullYear(), now.getMonth() + 1, 0),
      });
    }

    // Ordenar: critical primero, luego warning, luego info
    const sorted = alerts.sort((a, b) => {
      const order: Record<AlertSeverity, number> = { critical: 0, warning: 1, info: 2 };
      return order[a.severity] - order[b.severity];
    });

    const enriched = await enrichCriticalAlerts(sorted);

    return { alerts: enriched, generatedAt: now, isMock: false };
  } catch {
    return { alerts: [], generatedAt: now, isMock: false };
  }
}

async function enrichCriticalAlerts(alerts: ProactiveAlert[]): Promise<ProactiveAlert[]> {
  const critical = alerts.find((a) => a.severity === 'critical');
  if (!critical) return alerts;

  try {
    const result = await complete({
      systemPrompt:
        'Eres GainoraAI. Añade 1 frase de consejo práctico a este aviso fiscal. Solo la frase, en español, sin comillas.',
      messages: [
        {
          role: 'user',
          content: `Aviso: ${critical.title}\n\n${critical.body}\n\nConsejo adicional:`,
        },
      ],
      temperature: 0.2,
      maxOutputTokens: 80,
    });

    if (!result.isMock && result.text.length > 10 && result.text.length < 200) {
      return alerts.map((a) =>
        a.id === critical.id ? { ...a, body: a.body + ' ' + result.text.trim() } : a,
      );
    }
  } catch {
    // continue without enrichment
  }

  return alerts;
}

function fmtCur(n: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(n);
}
