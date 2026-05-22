// ============================================================================
// dashboard.controller.ts — Métricas del negocio (Fase 5)
// ============================================================================
// Acepta rango temporal variable (week/month/quarter/year/custom).
// Calcula rentabilidad AGRUPANDO CONTRATOS (no proyectos). Proyectos siguen
// apareciendo en la respuesta por compat con el frontend actual — se calculan
// sumando la rentabilidad de sus contratos activos.
// Incluye endpoint /projection?months=N para proyección pura.
// ============================================================================

import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma.js';
import {
  normalizeToMonthly,
  calculateContractProfitability,
  calculateBusinessMetrics,
  round2,
  type ContractProfitabilityInput,
  type MaintenanceMode,
  type BillingMode,
  type CostingMode,
} from '../services/profitability.js';
import { generateModel303Pdf, generateModel130Pdf } from '../services/taxModelPdf.js';
import {
  buildTaxSummary,
  buildTaxBreakdown,
  buildAnnualSummary390,
  buildModel349,
  buildModel100,
  computeIncome,
  type TaxSummaryData,
  type TaxCriterion,
  type TaxRegime,
  type InvoiceInput,
  type FixedCostInput,
  type VariableCostInput,
  type InvoiceBreakdownInput,
  type FixedCostBreakdownInput,
  type VariableCostBreakdownInput,
  type InvoiceForModel349,
} from '../services/taxSummaryService.js';

// ---------------------------------------------------------------------------
// Helpers de rango temporal
// ---------------------------------------------------------------------------

type RangeKey = 'week' | 'month' | 'quarter' | 'year' | 'custom';

interface ResolvedRange {
  from: Date;
  to: Date;
  monthsInRange: number;
  period: RangeKey;
}

function resolveRange(param: string | undefined, from?: string, to?: string): ResolvedRange {
  const now = new Date();
  let start: Date;
  let end: Date;
  const period = (param ?? 'month') as RangeKey;

  if (period === 'custom' && from && to) {
    start = new Date(from);
    end = new Date(to);
  } else if (period === 'week') {
    const day = now.getDay(); // 0 = domingo
    const diff = day === 0 ? 6 : day - 1;
    start = new Date(now);
    start.setDate(now.getDate() - diff);
    start.setHours(0, 0, 0, 0);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);
  } else if (period === 'quarter') {
    const q = Math.floor(now.getMonth() / 3);
    start = new Date(now.getFullYear(), q * 3, 1);
    end = new Date(now.getFullYear(), (q + 1) * 3, 0, 23, 59, 59, 999);
  } else if (period === 'year') {
    start = new Date(now.getFullYear(), 0, 1);
    end = new Date(now.getFullYear(), 11, 31, 23, 59, 59, 999);
  } else {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  }

  const monthsInRange = Math.max(
    1,
    (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()) + 1,
  );

  return { from: start, to: end, monthsInRange, period };
}

// ---------------------------------------------------------------------------
// GET /api/v1/dashboard
// ---------------------------------------------------------------------------

export async function getMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const { from, to, monthsInRange, period } = resolveRange(
      req.query.range as string | undefined,
      req.query.from as string | undefined,
      req.query.to as string | undefined,
    );

    // Contratos activos en el rango: status ACTIVE y (endedAt null o endedAt >= from)
    const activeContracts = await prisma.contract.findMany({
      where: {
        tenantId,
        status: 'ACTIVE',
        startedAt: { lte: to },
        OR: [{ endedAt: null }, { endedAt: { gte: from } }],
      },
      include: {
        project: {
          select: { id: true, name: true, productMaintenanceCost: true, billingMode: true },
        },
        client: { select: { id: true, name: true } },
        timeEntries: {
          where: { startedAt: { gte: from, lte: to } },
          include: { user: { select: { hourlyCost: true } } },
        },
        varCosts: { where: { date: { gte: from, lte: to } } },
        issues: {
          include: {
            timeEntries: {
              where: { startedAt: { gte: from, lte: to } },
              include: { user: { select: { hourlyCost: true } } },
            },
            varCosts: { where: { date: { gte: from, lte: to } } },
          },
        },
      },
    });

    const activeContractsCount = activeContracts.length;

    // Configuración de coste/capacidad del tenant — necesaria tanto en
    // el cálculo por contrato (costingMode) como en el cálculo global.
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        plannedCapacityHours: true,
        targetMarginPct: true,
        costingMode: true,
        reliabilityMinHours: true,
      },
    });
    const tenantCostingMode: CostingMode = (tenant?.costingMode ?? 'ABSORPTION') as CostingMode;

    // Costes fijos del tenant
    const fixedCosts = await prisma.fixedCost.findMany({ where: { tenantId, isActive: true } });
    const fixedPerMonth = fixedCosts.reduce(
      (s, fc) => s + normalizeToMonthly(Number(fc.amount), fc.frequency),
      0,
    );

    // Coste de mantenimiento de productos con contratos activos (una vez por proyecto)
    const productMaintByProject = new Map<string, number>();
    for (const c of activeContracts) {
      if (!productMaintByProject.has(c.project.id)) {
        productMaintByProject.set(c.project.id, Number(c.project.productMaintenanceCost ?? 0));
      }
    }
    const productMaintPerMonth = Array.from(productMaintByProject.values()).reduce(
      (s, v) => s + v,
      0,
    );

    const totalMonthlyCostsInRange = (fixedPerMonth + productMaintPerMonth) * monthsInRange;

    // Contratos activos por producto (para reparto de mantenimiento SHARED)
    const contractsByProduct: Record<string, number> = {};
    for (const c of activeContracts) {
      contractsByProduct[c.project.id] = (contractsByProduct[c.project.id] ?? 0) + 1;
    }

    // Rentabilidad por contrato
    const contractsMetrics = activeContracts.map((c) => {
      // Separar entries/costs de issues facturables (cuentan como trabajo normal)
      // de los de issues NO facturables (cuentan como coste extra, reducen margen).
      const billableIssues = c.issues.filter((i) => i.isBillable);
      const nonBillableIssues = c.issues.filter((i) => !i.isBillable);

      const allTimeEntries = [...c.timeEntries, ...billableIssues.flatMap((i) => i.timeEntries)];
      const allVarCosts = [...c.varCosts, ...billableIssues.flatMap((i) => i.varCosts)];

      const timeEntriesInput = allTimeEntries.map((te) => ({
        durationMin: te.durationMin,
        hourlyCost: Number(te.user.hourlyCost ?? 0),
        isBillable: te.isBillable,
      }));
      const varCostsInput = allVarCosts.map((vc) => ({
        amount: Number(vc.amount),
        quantity: Number(vc.quantity ?? 1),
        priceIncludesVat: vc.priceIncludesVat ?? false,
        vatRate: Number(vc.vatRate ?? 21),
        markupPct: vc.markupPct != null ? Number(vc.markupPct) : null,
      }));

      // Coste de issues no facturables: labor interno + partes (con IVA)
      let nonBillableIssueCost = 0;
      for (const issue of nonBillableIssues) {
        const labor = issue.timeEntries.reduce(
          (s, te) => s + (te.durationMin / 60) * Number(te.user.hourlyCost ?? 0),
          0,
        );
        const parts = issue.varCosts.reduce((s, vc) => {
          const qty = Number(vc.quantity ?? 1);
          const base = Number(vc.amount);
          const vat = Number(vc.vatRate ?? 21);
          const unit = vc.priceIncludesVat ? base : base * (1 + vat / 100);
          return s + unit * qty;
        }, 0);
        nonBillableIssueCost += labor + parts;
      }

      const startedInRange = c.startedAt >= from && c.startedAt <= to;

      const input: ContractProfitabilityInput = {
        billingMode: c.billingMode as BillingMode,
        price: Number(c.price),
        budgetAmount: c.billingMode === 'FIXED' || c.billingMode === 'HYBRID' ? Number(c.price) : 0,
        setupFee: Number(c.setupFee ?? 0),
        hourlyRate: Number(c.hourlyRate ?? 0),
        partsMarkupPct: Number(c.partsMarkupPct ?? 0),
        maintenanceMode: c.maintenanceMode as MaintenanceMode,
        maintenanceExtraPct: Number(c.maintenanceExtraPct ?? 0),
        maintenanceFixedAmount: Number(c.maintenanceFixedAmount ?? 0),
        productMaintenanceCost: Number(c.project.productMaintenanceCost ?? 0),
        activeContractsOfProduct: contractsByProduct[c.project.id] ?? 1,
        priceIncludesVat: c.priceIncludesVat,
        vatRate: Number(c.vatRate ?? 21),
        monthsInRange,
        startedInRange,
        timeEntries: timeEntriesInput,
        variableCosts: varCostsInput,
        nonBillableIssueCost,
        totalMonthlyCosts: totalMonthlyCostsInRange,
        activeContractsCount,
        costingMode: tenantCostingMode,
      };

      const profitability = calculateContractProfitability(input);

      return { contract: c, profitability };
    });

    // Nota: el bloque legacyProjects que metía Contracts ficticios con
    // id `legacy_*` se eliminó en S2.2. Los proyectos sin contratos se
    // migraron one-shot con migrate-legacy-projects-to-contracts.ts.
    // De ahora en adelante, todo proyecto ACTIVE debe tener al menos un
    // contrato; si no lo tiene, no aparece en el dashboard hasta que el
    // usuario lo cree.

    // Agregar a nivel proyecto (compat con frontend actual)
    const projectsMap = new Map<string, any>();
    for (const { contract, profitability } of contractsMetrics) {
      const key = contract.project.id;
      if (!projectsMap.has(key)) {
        projectsMap.set(key, {
          id: contract.project.id,
          name: contract.project.name,
          clientName: contract.client.name,
          billingMode: contract.billingMode,
          revenue: 0,
          directCost: 0,
          indirectCost: 0,
          laborCost: 0,
          partsCost: 0,
          netMargin: 0,
          totalHours: 0,
          contractCount: 0,
          profitabilityPct: 0,
        });
      }
      const p = projectsMap.get(key);
      p.revenue += profitability.revenue;
      p.directCost += profitability.directCost;
      p.indirectCost += profitability.indirectCost;
      p.laborCost += profitability.laborCost;
      p.partsCost += profitability.partsCost;
      p.netMargin += profitability.netMargin;
      p.totalHours += profitability.totalHours;
      p.contractCount += 1;
    }
    const projectsList = Array.from(projectsMap.values())
      .map((p) => ({
        ...p,
        revenue: round2(p.revenue),
        directCost: round2(p.directCost),
        indirectCost: round2(p.indirectCost),
        laborCost: round2(p.laborCost),
        partsCost: round2(p.partsCost),
        netMargin: round2(p.netMargin),
        totalHours: round2(p.totalHours),
        profitabilityPct: p.revenue > 0 ? round2((p.netMargin / p.revenue) * 100) : 0,
      }))
      .sort((a, b) => b.netMargin - a.netMargin);

    // Business metrics
    const totalBillableHours = contractsMetrics.reduce(
      (s, { profitability }) => s + profitability.billableHours,
      0,
    );
    const totalDirectCosts = contractsMetrics.reduce(
      (s, { profitability }) => s + profitability.directCost,
      0,
    );

    const business = calculateBusinessMetrics({
      // Costes FIJOS del rango — separados de los directos.
      totalFixedCosts: totalMonthlyCostsInRange,
      // Costes DIRECTOS del rango: mano de obra + piezas (ya por contrato).
      totalDirectCosts,
      totalBillableHours,
      plannedCapacityHours: tenant?.plannedCapacityHours ?? 160,
      targetMarginPct: Number(tenant?.targetMarginPct ?? 30),
      costingMode: tenantCostingMode,
      monthsInRange,
      reliabilityMinHours: tenant?.reliabilityMinHours ?? 5,
    });

    // Recurring revenue (MRR) — siempre en NETO para que el dashboard refleje
    // ingreso real del negocio, no el bruto que va a Hacienda.
    const mrr = activeContracts
      .filter((c) => c.billingMode === 'SUBSCRIPTION')
      .reduce((s, c) => {
        const price = Number(c.price);
        const vat = Number(c.vatRate ?? 21);
        const net = c.priceIncludesVat ? price / (1 + vat / 100) : price;
        return s + net;
      }, 0);

    res.json({
      success: true,
      data: {
        business,
        projects: projectsList,
        contracts: contractsMetrics.map(({ contract, profitability }) => ({
          id: contract.id,
          projectId: contract.project.id,
          projectName: contract.project.name,
          clientId: contract.client.id,
          clientName: contract.client.name,
          tier: contract.tier,
          billingMode: contract.billingMode,
          status: contract.status,
          price: Number(contract.price),
          ...profitability,
        })),
        summary: {
          activeProjectCount: projectsMap.size,
          activeContractCount: activeContractsCount,
          totalFixedCostsMonthly: round2(fixedPerMonth),
          totalBillableHours: round2(totalBillableHours),
          recurringRevenue: round2(mrr),
          monthsInRange,
          range: {
            from: from.toISOString(),
            to: to.toISOString(),
            period,
          },
          // Compat con el frontend actual:
          monthRange: { from: from.toISOString(), to: to.toISOString() },
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

// ---------------------------------------------------------------------------
// GET /api/v1/dashboard/projection?months=N
// ---------------------------------------------------------------------------

export async function getProjection(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const parsed = parseInt((req.query.months as string) ?? '12', 10);
    const months = Math.min(60, Math.max(1, isNaN(parsed) ? 12 : parsed));

    const activeSubs = await prisma.contract.findMany({
      where: {
        tenantId,
        billingMode: 'SUBSCRIPTION',
        status: 'ACTIVE',
      },
      include: {
        project: { select: { id: true, productMaintenanceCost: true } },
      },
    });

    // MRR en NETO (igual que en /dashboard) para análisis de rentabilidad real.
    const mrr = activeSubs.reduce((s, c) => {
      const price = Number(c.price);
      const vat = Number(c.vatRate ?? 21);
      const net = c.priceIncludesVat ? price / (1 + vat / 100) : price;
      return s + net;
    }, 0);
    const activeSubsCount = activeSubs.length;

    const fixedCosts = await prisma.fixedCost.findMany({ where: { tenantId, isActive: true } });
    const fixedMonthly = fixedCosts.reduce(
      (s, fc) => s + normalizeToMonthly(Number(fc.amount), fc.frequency),
      0,
    );

    // productMaintenanceCost sumado una vez por proyecto
    const seen = new Set<string>();
    let productMaintMonthly = 0;
    for (const c of activeSubs) {
      if (!seen.has(c.project.id)) {
        seen.add(c.project.id);
        productMaintMonthly += Number(c.project.productMaintenanceCost ?? 0);
      }
    }

    const monthlyCosts = fixedMonthly + productMaintMonthly;

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentTime = await prisma.timeEntry.findMany({
      where: {
        tenantId,
        contract: { billingMode: 'SUBSCRIPTION', status: 'ACTIVE' },
        startedAt: { gte: thirtyDaysAgo },
      },
      include: { user: { select: { hourlyCost: true } } },
    });
    const recentParts = await prisma.variableCost.findMany({
      where: {
        tenantId,
        contract: { billingMode: 'SUBSCRIPTION', status: 'ACTIVE' },
        date: { gte: thirtyDaysAgo },
      },
    });

    let avgDirectCostMonthly = 0;
    for (const te of recentTime) {
      avgDirectCostMonthly += (te.durationMin / 60) * Number(te.user.hourlyCost ?? 0);
    }
    for (const vc of recentParts) {
      const qty = Number(vc.quantity ?? 1);
      const vat = Number(vc.vatRate ?? 21);
      const base = Number(vc.amount);
      const real = vc.priceIncludesVat ? base : base * (1 + vat / 100);
      avgDirectCostMonthly += real * qty;
    }

    const totalMonthlyCosts = monthlyCosts + avgDirectCostMonthly;

    res.json({
      success: true,
      data: {
        months,
        mrr: round2(mrr),
        monthlyCosts: round2(totalMonthlyCosts),
        projectedRevenue: round2(mrr * months),
        projectedCosts: round2(totalMonthlyCosts * months),
        projectedProfit: round2((mrr - totalMonthlyCosts) * months),
        activeSubscriptions: activeSubsCount,
        avgRevenuePerSub: activeSubsCount > 0 ? round2(mrr / activeSubsCount) : 0,
      },
    });
  } catch (error) {
    next(error);
  }
}

// ===========================================================================
// GET /api/v1/dashboard/collections-health
// ===========================================================================
// Métricas de morosidad: DSO global y por cliente, top 3 clientes que más
// tardan en pagar, y desglose del pendiente por antigüedad (0-30, 30-60,
// 60-90, 90+ días).
// ===========================================================================
export async function getCollectionsHealth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const now = new Date();

    const payments = await prisma.payment.findMany({
      where: { tenantId },
      include: {
        contract: {
          select: {
            id: true,
            client: { select: { id: true, name: true } },
          },
        },
      },
    });

    // DSO = Days Sales Outstanding = días promedio entre creación del pago
    // y su cobro. Solo se computa en payments PAID.
    const paid = payments.filter((p) => p.status === 'PAID' && p.paidAt);
    const dsoSamples: number[] = [];
    const dsoByClient: Map<string, { name: string; sum: number; count: number }> = new Map();

    for (const p of paid) {
      const days = Math.max(
        0,
        Math.round((new Date(p.paidAt!).getTime() - new Date(p.createdAt).getTime()) / 86_400_000),
      );
      dsoSamples.push(days);
      const cid = p.contract.client.id;
      const cnam = p.contract.client.name;
      const cur = dsoByClient.get(cid) ?? { name: cnam, sum: 0, count: 0 };
      cur.sum += days;
      cur.count++;
      dsoByClient.set(cid, cur);
    }

    const dsoGlobal =
      dsoSamples.length > 0
        ? Math.round(dsoSamples.reduce((s, n) => s + n, 0) / dsoSamples.length)
        : null;

    const slowestClients = Array.from(dsoByClient.entries())
      .map(([id, v]) => ({
        clientId: id,
        name: v.name,
        avgDays: Math.round(v.sum / v.count),
        invoicesPaid: v.count,
      }))
      .filter((c) => c.invoicesPaid >= 1)
      .sort((a, b) => b.avgDays - a.avgDays)
      .slice(0, 3);

    // Pendiente por antigüedad (sólo PENDING y PARTIAL)
    const buckets = { d0_30: 0, d30_60: 0, d60_90: 0, d90_plus: 0 };
    let totalPendingGross = 0;
    let totalPendingNet = 0;

    for (const p of payments) {
      if (p.status === 'PAID') continue;
      const remaining = Math.max(0, Number(p.amountDue) - Number(p.amountPaid));
      if (remaining === 0) continue;
      const ageDays = Math.max(
        0,
        Math.round((now.getTime() - new Date(p.createdAt).getTime()) / 86_400_000),
      );
      // Net pendiente proporcional
      const dueGross = Number(p.amountDue);
      const fraction = dueGross > 0 ? remaining / dueGross : 0;
      const netRemaining = Number(p.amountNet) * fraction;

      totalPendingGross += remaining;
      totalPendingNet += netRemaining;

      if (ageDays < 30) buckets.d0_30 += remaining;
      else if (ageDays < 60) buckets.d30_60 += remaining;
      else if (ageDays < 90) buckets.d60_90 += remaining;
      else buckets.d90_plus += remaining;
    }

    res.json({
      success: true,
      data: {
        dsoGlobalDays: dsoGlobal,
        invoicesPaid: paid.length,
        slowestClients,
        pendingByAge: {
          d0_30: round2(buckets.d0_30),
          d30_60: round2(buckets.d30_60),
          d60_90: round2(buckets.d60_90),
          d90_plus: round2(buckets.d90_plus),
        },
        totalPendingGross: round2(totalPendingGross),
        totalPendingNet: round2(totalPendingNet),
      },
    });
  } catch (error) {
    next(error);
  }
}

// ===========================================================================
// GET /api/v1/dashboard/tax-summary?year=YYYY&quarter=1|2|3|4
// ===========================================================================
// Resumen fiscal trimestral pensado para autónomos en España. Calcula los
// números base de los modelos 303 (IVA) y 130 (IRPF). El cálculo vive en
// src/services/taxSummaryService.ts (puro, sin Prisma, testeable).
// Este controller solo carga los datos y delega.
//
// IMPORTANTE: Gainora entrega los NÚMEROS, no presenta la declaración.
// El usuario los lleva a la web AEAT o a su gestor.
// ===========================================================================

export type { TaxSummaryData } from '../services/taxSummaryService.js';

export async function computeTaxSummary(
  tenantId: string,
  year: number,
  quarter: number,
): Promise<TaxSummaryData> {
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const to = new Date(Date.UTC(year, quarter * 3, 1));

  const [tenant, invoicesRaw, fixedCostsRaw, varCostsRaw] = await Promise.all([
    prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { taxCriterion: true, settings: true },
    }),
    prisma.invoice.findMany({
      where: { tenantId, status: { not: 'VOIDED' } },
      include: {
        lines: true,
        payment: { include: { transactions: true } },
        client: { select: { taxRegime: true } },
        // Para rectificativas con motivo MATERIAL_ERROR necesitamos la
        // issueDate de la original para aplicar al Q correcto del 303.
        rectifies: { select: { issueDate: true } },
      },
    }),
    prisma.fixedCost.findMany({ where: { tenantId, isActive: true } }),
    prisma.variableCost.findMany({
      where: { tenantId, date: { gte: yearStart, lt: to } },
    }),
  ]);

  const criterion: TaxCriterion = tenant?.taxCriterion ?? 'ACCRUAL';

  const invoices: InvoiceInput[] = invoicesRaw.map((inv) => {
    // Hallazgo #5 (RD 1619/2012 Art. 15): rectificativas por MATERIAL_ERROR
    // se aplican al Q de la factura ORIGINAL, no al Q de su emisión.
    // Para los demás motivos (POST_DISCOUNT, RETURN, etc.) el applyAt
    // permanece undefined y el servicio cae a issueDate.
    const appliedAt =
      inv.rectificationReason === 'MATERIAL_ERROR' && inv.rectifies
        ? inv.rectifies.issueDate
        : undefined;
    return {
      status: inv.status,
      issueDate: inv.issueDate,
      appliedAt,
      subtotalNet: Number(inv.subtotalNet),
      totalVat: Number(inv.totalVat),
      totalIrpf: Number(inv.totalIrpf),
      totalGross: Number(inv.totalGross),
      taxRegime: (inv.client?.taxRegime ?? 'NATIONAL') as TaxRegime,
      lines: inv.lines.map((l) => ({
        vatRate: Number(l.vatRate),
        lineNet: Number(l.lineNet),
        surchargeRate: Number(l.surchargeRate),
        lineSurcharge: Number(l.lineSurcharge),
      })),
      transactions: (inv.payment?.transactions ?? []).map((t) => ({
        paidAt: t.paidAt,
        amount: Number(t.amount),
      })),
    };
  });

  const fixedCosts: FixedCostInput[] = fixedCostsRaw.map((fc) => ({
    amount: Number(fc.amount),
    vatRate: Number(fc.vatRate),
    frequency: fc.frequency,
    isInvestment: fc.isInvestment,
    isActive: fc.isActive,
  }));

  const variableCosts: VariableCostInput[] = varCostsRaw.map((vc) => ({
    amount: Number(vc.amount),
    quantity: vc.quantity == null ? 1 : Number(vc.quantity),
    vatRate: vc.vatRate == null ? 0 : Number(vc.vatRate),
    priceIncludesVat: vc.priceIncludesVat,
    isInvestment: vc.isInvestment,
    date: vc.date,
  }));

  // Año anterior: agregamos ingresos para que mayBeExempt use la base
  // correcta (Art. 109.2 RIRPF). Si el tenant no tiene facturas del año
  // pasado, previousYearIncome.net=0 y el servicio cae al fallback.
  const prevYearStart = new Date(Date.UTC(year - 1, 0, 1));
  const prevYearEnd = new Date(Date.UTC(year, 0, 1));
  const prevYearAgg = computeIncome(invoices, criterion, prevYearStart, prevYearEnd);
  const previousYearIncome = { net: prevYearAgg.net, irpf: prevYearAgg.irpf };

  const settingsObj = (tenant?.settings ?? {}) as Record<string, unknown>;
  const taxOverrides = (settingsObj.taxOverrides ?? {}) as {
    model130?: Record<string, Record<string, number>>;
    model303?: Record<string, Record<string, number>>;
  };
  // `irpfRate` puede venir como porcentaje (15 = 15%) o como fracción (0.15).
  // Aceptamos ambos formatos: >1 lo dividimos por 100. Si no existe, undefined
  // y el servicio aplica DEFAULT_IRPF_RATE (0.15).
  const rawIrpf = settingsObj.irpfRate;
  const irpfBaseRate =
    typeof rawIrpf === 'number' ? (rawIrpf > 1 ? rawIrpf / 100 : rawIrpf) : undefined;

  return buildTaxSummary({
    year,
    quarter,
    criterion,
    invoices,
    fixedCosts,
    variableCosts,
    taxOverridesModel130: taxOverrides.model130,
    taxOverridesModel303: taxOverrides.model303,
    irpfBaseRate,
    previousYearIncome,
  });
}

export async function getTaxSummary(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const yearStr = String(req.query.year ?? new Date().getFullYear());
    const quarterStr = String(req.query.quarter ?? Math.floor(new Date().getMonth() / 3) + 1);
    const year = parseInt(yearStr, 10);
    const quarter = Math.min(4, Math.max(1, parseInt(quarterStr, 10)));
    if (!Number.isFinite(year)) {
      res.status(400).json({ error: { message: 'Año inválido' } });
      return;
    }
    const data = await computeTaxSummary(tenantId, year, quarter);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

// ===========================================================================
// GET /api/v1/dashboard/tax-summary/:model/pdf?year=YYYY&quarter=1|2|3|4
// ===========================================================================
// Genera el PDF preformulario del modelo solicitado (303 o 130).
// Reusa los datos calculados por computeTaxSummary y los formatea con
// taxModelPdf.ts. No es documento oficial AEAT, sólo hoja resumen.
// ===========================================================================
export async function getTaxModelPdf(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const model = String(req.params.model ?? '').toLowerCase();
    if (model !== '303' && model !== '130') {
      res.status(404).json({ error: { message: 'Modelo no soportado' } });
      return;
    }
    const yearStr = String(req.query.year ?? new Date().getFullYear());
    const quarterStr = String(req.query.quarter ?? Math.floor(new Date().getMonth() / 3) + 1);
    const year = parseInt(yearStr, 10);
    const quarter = Math.min(4, Math.max(1, parseInt(quarterStr, 10)));
    if (!Number.isFinite(year)) {
      res.status(400).json({ error: { message: 'Año inválido' } });
      return;
    }

    const [data, tenant] = await Promise.all([
      computeTaxSummary(tenantId, year, quarter),
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { name: true, taxId: true, settings: true },
      }),
    ]);

    const settings = (tenant?.settings ?? {}) as Record<string, unknown>;
    const billing = (settings.billing ?? {}) as Record<string, unknown>;
    const emitter = {
      tenantName: tenant?.name ?? '—',
      tenantTaxId: tenant?.taxId ?? null,
      fullName: (billing.fullName as string | null) ?? null,
      taxId: tenant?.taxId ?? null,
      address: (billing.address as string | null) ?? null,
      postalCode: (billing.postalCode as string | null) ?? null,
      city: (billing.city as string | null) ?? null,
      country: (billing.country as string | null) ?? 'España',
    };

    const pdf =
      model === '303'
        ? await generateModel303Pdf(data, emitter)
        : await generateModel130Pdf(data, emitter);

    const fileName = `modelo-${model}-${data.period.label.replace(' ', '-')}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${fileName}"`);
    res.send(pdf);
  } catch (error) {
    next(error);
  }
}

// ===========================================================================
// GET /api/v1/dashboard/tax-summary/breakdown?year=YYYY&quarter=1|2|3|4
// ===========================================================================
// Devuelve el desglose factura-a-factura y coste-a-coste de los números del
// tax-summary del trimestre. Criterio #5 del sello de fiabilidad 99.99%:
// permite al usuario hacer click en cualquier casilla y ver QUÉ se sumó.
//
// No es un PDF ni un export — es JSON para que la UI renderice una tabla.
// ===========================================================================
export async function getTaxBreakdown(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const yearStr = String(req.query.year ?? new Date().getFullYear());
    const quarterStr = String(req.query.quarter ?? Math.floor(new Date().getMonth() / 3) + 1);
    const year = parseInt(yearStr, 10);
    const quarter = Math.min(4, Math.max(1, parseInt(quarterStr, 10)));
    if (!Number.isFinite(year)) {
      res.status(400).json({ error: { message: 'Año inválido' } });
      return;
    }

    const yearStart = new Date(Date.UTC(year, 0, 1));
    const yearEnd = new Date(Date.UTC(year, 12, 1));

    const [tenant, invoicesRaw, fixedCostsRaw, varCostsRaw] = await Promise.all([
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { taxCriterion: true } }),
      prisma.invoice.findMany({
        where: { tenantId, status: { not: 'VOIDED' } },
        include: {
          lines: true,
          payment: { include: { transactions: true } },
          client: { select: { name: true, taxRegime: true } },
          series: { select: { code: true } },
          rectifies: {
            select: { issueDate: true, number: true, series: { select: { code: true } } },
          },
        },
      }),
      prisma.fixedCost.findMany({ where: { tenantId, isActive: true } }),
      prisma.variableCost.findMany({
        where: { tenantId, date: { gte: yearStart, lt: yearEnd } },
      }),
    ]);

    const criterion: TaxCriterion = tenant?.taxCriterion ?? 'ACCRUAL';

    const invoices: InvoiceBreakdownInput[] = invoicesRaw.map((inv) => {
      const appliedAt =
        inv.rectificationReason === 'MATERIAL_ERROR' && inv.rectifies
          ? inv.rectifies.issueDate
          : undefined;
      return {
        id: inv.id,
        number: inv.number != null ? `${inv.series.code}-${inv.number}` : null,
        series: inv.series.code,
        status: inv.status,
        issueDate: inv.issueDate,
        appliedAt,
        subtotalNet: Number(inv.subtotalNet),
        totalVat: Number(inv.totalVat),
        totalIrpf: Number(inv.totalIrpf),
        totalGross: Number(inv.totalGross),
        taxRegime: (inv.client?.taxRegime ?? 'NATIONAL') as TaxRegime,
        clientName: inv.client?.name ?? '—',
        rectificationReason: inv.rectificationReason ?? null,
        rectifies: inv.rectifies
          ? {
              number:
                inv.rectifies.number != null
                  ? `${inv.rectifies.series.code}-${inv.rectifies.number}`
                  : null,
              series: inv.rectifies.series.code,
            }
          : null,
        lines: inv.lines.map((l) => ({
          vatRate: Number(l.vatRate),
          lineNet: Number(l.lineNet),
          surchargeRate: Number(l.surchargeRate),
          lineSurcharge: Number(l.lineSurcharge),
        })),
        transactions: (inv.payment?.transactions ?? []).map((t) => ({
          paidAt: t.paidAt,
          amount: Number(t.amount),
        })),
      };
    });

    const fixedCosts: FixedCostBreakdownInput[] = fixedCostsRaw.map((fc) => ({
      id: fc.id,
      name: fc.name,
      amount: Number(fc.amount),
      vatRate: Number(fc.vatRate),
      frequency: fc.frequency,
      isInvestment: fc.isInvestment,
      isActive: fc.isActive,
    }));

    const variableCosts: VariableCostBreakdownInput[] = varCostsRaw.map((vc) => ({
      id: vc.id,
      name: vc.name,
      amount: Number(vc.amount),
      quantity: vc.quantity == null ? 1 : Number(vc.quantity),
      vatRate: vc.vatRate == null ? 0 : Number(vc.vatRate),
      priceIncludesVat: vc.priceIncludesVat,
      isInvestment: vc.isInvestment,
      date: vc.date,
    }));

    const data = buildTaxBreakdown({
      year,
      quarter,
      criterion,
      invoices,
      fixedCosts,
      variableCosts,
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

// ===========================================================================
// GET /api/v1/dashboard/tax-summary/390?year=YYYY  (Modelo 390 anual)
// ===========================================================================
export async function getModel390(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const yearStr = String(req.query.year ?? new Date().getFullYear() - 1);
    const year = parseInt(yearStr, 10);
    if (!Number.isFinite(year)) {
      res.status(400).json({ error: { message: 'Año inválido' } });
      return;
    }
    const yearStart = new Date(Date.UTC(year, 0, 1));
    const yearEnd = new Date(Date.UTC(year + 1, 0, 1));
    const [tenant, invoicesRaw, fixedCostsRaw, varCostsRaw] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { taxCriterion: true, settings: true },
      }),
      prisma.invoice.findMany({
        where: { tenantId, status: { not: 'VOIDED' } },
        include: {
          lines: true,
          payment: { include: { transactions: true } },
          client: { select: { taxRegime: true } },
          rectifies: { select: { issueDate: true } },
        },
      }),
      prisma.fixedCost.findMany({ where: { tenantId, isActive: true } }),
      prisma.variableCost.findMany({ where: { tenantId, date: { gte: yearStart, lt: yearEnd } } }),
    ]);
    const criterion: TaxCriterion = tenant?.taxCriterion ?? 'ACCRUAL';
    const invoices: InvoiceInput[] = invoicesRaw.map((inv) => ({
      status: inv.status,
      issueDate: inv.issueDate,
      appliedAt:
        inv.rectificationReason === 'MATERIAL_ERROR' && inv.rectifies
          ? inv.rectifies.issueDate
          : undefined,
      subtotalNet: Number(inv.subtotalNet),
      totalVat: Number(inv.totalVat),
      totalIrpf: Number(inv.totalIrpf),
      totalGross: Number(inv.totalGross),
      taxRegime: (inv.client?.taxRegime ?? 'NATIONAL') as TaxRegime,
      lines: inv.lines.map((l) => ({
        vatRate: Number(l.vatRate),
        lineNet: Number(l.lineNet),
        surchargeRate: Number(l.surchargeRate),
        lineSurcharge: Number(l.lineSurcharge),
      })),
      transactions: (inv.payment?.transactions ?? []).map((t) => ({
        paidAt: t.paidAt,
        amount: Number(t.amount),
      })),
    }));
    const fixedCosts: FixedCostInput[] = fixedCostsRaw.map((fc) => ({
      amount: Number(fc.amount),
      vatRate: Number(fc.vatRate),
      frequency: fc.frequency,
      isInvestment: fc.isInvestment,
      isActive: fc.isActive,
    }));
    const variableCosts: VariableCostInput[] = varCostsRaw.map((vc) => ({
      amount: Number(vc.amount),
      quantity: vc.quantity == null ? 1 : Number(vc.quantity),
      vatRate: vc.vatRate == null ? 0 : Number(vc.vatRate),
      priceIncludesVat: vc.priceIncludesVat,
      isInvestment: vc.isInvestment,
      date: vc.date,
    }));
    const settingsObj = (tenant?.settings ?? {}) as Record<string, unknown>;
    const taxOverrides = (settingsObj.taxOverrides ?? {}) as {
      model303?: Record<string, Record<string, number>>;
    };
    const data = buildAnnualSummary390({
      year,
      criterion,
      invoices,
      fixedCosts,
      variableCosts,
      taxOverridesModel303: taxOverrides.model303,
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

// ===========================================================================
// GET /api/v1/dashboard/tax-summary/349?year=YYYY&quarter=Q  (Modelo 349)
// ===========================================================================
export async function getModel349(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const yearStr = String(req.query.year ?? new Date().getFullYear());
    const quarterStr = String(req.query.quarter ?? Math.floor(new Date().getMonth() / 3) + 1);
    const year = parseInt(yearStr, 10);
    const quarter = Math.min(4, Math.max(1, parseInt(quarterStr, 10))) as 1 | 2 | 3 | 4;
    if (!Number.isFinite(year)) {
      res.status(400).json({ error: { message: 'Año inválido' } });
      return;
    }
    const [tenant, invoicesRaw] = await Promise.all([
      prisma.tenant.findUnique({ where: { id: tenantId }, select: { taxCriterion: true } }),
      prisma.invoice.findMany({
        where: { tenantId, status: { not: 'VOIDED' } },
        include: {
          lines: true,
          payment: { include: { transactions: true } },
          client: { select: { name: true, taxRegime: true, taxId: true } },
          rectifies: { select: { issueDate: true } },
        },
      }),
    ]);
    const criterion: TaxCriterion = tenant?.taxCriterion ?? 'ACCRUAL';
    const invoices: InvoiceForModel349[] = invoicesRaw.map((inv) => ({
      status: inv.status,
      issueDate: inv.issueDate,
      appliedAt:
        inv.rectificationReason === 'MATERIAL_ERROR' && inv.rectifies
          ? inv.rectifies.issueDate
          : undefined,
      subtotalNet: Number(inv.subtotalNet),
      totalVat: Number(inv.totalVat),
      totalIrpf: Number(inv.totalIrpf),
      totalGross: Number(inv.totalGross),
      taxRegime: (inv.client?.taxRegime ?? 'NATIONAL') as TaxRegime,
      clientTaxId: inv.client?.taxId ?? null,
      clientName: inv.client?.name ?? '—',
      lines: inv.lines.map((l) => ({
        vatRate: Number(l.vatRate),
        lineNet: Number(l.lineNet),
        surchargeRate: Number(l.surchargeRate),
        lineSurcharge: Number(l.lineSurcharge),
      })),
      transactions: (inv.payment?.transactions ?? []).map((t) => ({
        paidAt: t.paidAt,
        amount: Number(t.amount),
      })),
    }));
    const data = buildModel349({ year, quarter, criterion, invoices });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

// ===========================================================================
// GET /api/v1/dashboard/tax-summary/100?year=YYYY  (Modelo 100 INDICATIVO)
// ===========================================================================
// Elena: "GOLPE EN LA MESA". Cálculo simplificado de la renta IRPF
// anual con tramos progresivos 2024. NO sustituye el borrador real
// de la AEAT — bandera isIndicative obligatoria en el output.
export async function getModel100(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const yearStr = String(req.query.year ?? new Date().getFullYear());
    const year = parseInt(yearStr, 10);
    if (!Number.isFinite(year)) {
      res.status(400).json({ error: { message: 'Año inválido' } });
      return;
    }
    const yearStart = new Date(Date.UTC(year, 0, 1));
    const yearEnd = new Date(Date.UTC(year + 1, 0, 1));

    const [tenant, invoicesRaw, fixedCostsRaw, varCostsRaw] = await Promise.all([
      prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { settings: true },
      }),
      prisma.invoice.findMany({
        where: {
          tenantId,
          status: { in: ['ISSUED', 'PAID'] },
          issueDate: { gte: yearStart, lt: yearEnd },
        },
      }),
      prisma.fixedCost.findMany({ where: { tenantId, isActive: true } }),
      prisma.variableCost.findMany({
        where: { tenantId, date: { gte: yearStart, lt: yearEnd } },
      }),
    ]);

    // Ingresos netos del año (subtotalNet — sin IVA).
    const netIncome = invoicesRaw.reduce((sum, inv) => sum + Number(inv.subtotalNet), 0);
    // IRPF retenido en todas las facturas.
    const irpfWithheld = invoicesRaw.reduce((sum, inv) => sum + Number(inv.totalIrpf), 0);

    // Gastos deducibles: variableCosts del año + 12 meses de fixedCosts.
    // (Simplificación: no proratemos por periodos parciales del año.)
    const variableExpenses = varCostsRaw.reduce(
      (sum, vc) => sum + Number(vc.amount) * (vc.quantity == null ? 1 : Number(vc.quantity)),
      0,
    );
    const fixedExpensesAnnual = fixedCostsRaw.reduce((sum, fc) => {
      const monthly =
        fc.frequency === 'YEARLY'
          ? Number(fc.amount) / 12
          : fc.frequency === 'QUARTERLY'
            ? Number(fc.amount) / 3
            : Number(fc.amount);
      return sum + monthly * 12;
    }, 0);
    const deductibleExpenses = variableExpenses + fixedExpensesAnnual;

    // Pagos fraccionados del 130 ya presentados (taxOverrides.model130).
    const settingsObj = (tenant?.settings ?? {}) as Record<string, unknown>;
    const taxOverrides = (settingsObj.taxOverrides ?? {}) as {
      model130?: Record<string, Record<string, number>>;
    };
    const overridesYear = taxOverrides.model130?.[String(year)] ?? {};
    const previousQuarterlyPayments = Object.values(overridesYear).reduce(
      (sum, v) => sum + (typeof v === 'number' && v > 0 ? v : 0),
      0,
    );

    const data = buildModel100({
      year,
      netIncome,
      deductibleExpenses,
      irpfWithheld,
      previousQuarterlyPayments,
    });
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}
