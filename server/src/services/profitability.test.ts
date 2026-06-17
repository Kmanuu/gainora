import { describe, expect, it } from 'vitest';
import {
  calculateBusinessMetrics,
  calculateContractProfitability,
  calculatePartBreakdown,
  calculateProjectProfitability,
  calculateSharedMaintenance,
  normalizeToMonthly,
  round2,
} from './profitability';

// ============================================================================
// normalizeToMonthly
// ============================================================================

describe('normalizeToMonthly', () => {
  it('MONTHLY → mismo importe', () => {
    expect(normalizeToMonthly(120, 'MONTHLY')).toBe(120);
  });

  it('QUARTERLY → dividido entre 3', () => {
    expect(normalizeToMonthly(300, 'QUARTERLY')).toBe(100);
    expect(normalizeToMonthly(100, 'QUARTERLY')).toBe(round2(100 / 3));
  });

  it('YEARLY → dividido entre 12', () => {
    expect(normalizeToMonthly(1200, 'YEARLY')).toBe(100);
    expect(normalizeToMonthly(100, 'YEARLY')).toBe(round2(100 / 12));
  });
});

// ============================================================================
// calculatePartBreakdown
// ============================================================================

describe('calculatePartBreakdown', () => {
  it('sin IVA propio (priceIncludesVat=false): añade el 21% al coste', () => {
    const r = calculatePartBreakdown({ amount: 100, priceIncludesVat: false });
    expect(r.realCost).toBe(121); // 100 * 1.21
    expect(r.clientPrice).toBe(121); // markup 0%
  });

  it('con IVA incluido (priceIncludesVat=true): no recalcula IVA', () => {
    const r = calculatePartBreakdown({ amount: 121, priceIncludesVat: true });
    expect(r.realCost).toBe(121);
    expect(r.clientPrice).toBe(121);
  });

  it('markup sobre el coste bruto', () => {
    const r = calculatePartBreakdown({ amount: 100, priceIncludesVat: false }, 20);
    expect(r.realCost).toBe(121);
    expect(r.clientPrice).toBe(round2(121 * 1.2)); // 145.20
  });

  it('markup por pieza sobreescribe el default', () => {
    const r = calculatePartBreakdown(
      { amount: 100, priceIncludesVat: false, markupPct: 50 },
      20,
    );
    expect(r.clientPrice).toBe(round2(121 * 1.5)); // 181.50
  });

  it('cantidad multiplicada correctamente', () => {
    const r = calculatePartBreakdown({ amount: 50, priceIncludesVat: true, quantity: 4 }, 0);
    expect(r.realCost).toBe(200);
    expect(r.clientPrice).toBe(200);
  });

  it('vatRate personalizado', () => {
    const r = calculatePartBreakdown({ amount: 100, priceIncludesVat: false, vatRate: 10 });
    expect(r.realCost).toBe(110); // 100 * 1.10
  });

  it('quantity=0 → realCost=0', () => {
    const r = calculatePartBreakdown({ amount: 100, priceIncludesVat: true, quantity: 0 });
    expect(r.realCost).toBe(0);
    expect(r.clientPrice).toBe(0);
  });
});

// ============================================================================
// calculateSharedMaintenance
// ============================================================================

describe('calculateSharedMaintenance', () => {
  it('1 contrato → coste total al completo', () => {
    expect(calculateSharedMaintenance(300, 1)).toBe(300);
  });

  it('3 contratos → 1/3 del coste', () => {
    expect(calculateSharedMaintenance(300, 3)).toBe(100);
  });

  it('0 contratos → trata como 1 (sin división por cero)', () => {
    expect(calculateSharedMaintenance(300, 0)).toBe(300);
  });

  it('coste 0 → siempre 0', () => {
    expect(calculateSharedMaintenance(0, 5)).toBe(0);
  });
});

// ============================================================================
// calculateBusinessMetrics
// ============================================================================

describe('calculateBusinessMetrics — fiabilidad', () => {
  const base = {
    totalFixedCosts: 2000,
    totalDirectCosts: 500,
    totalBillableHours: 5,
    plannedCapacityHours: 160,
    targetMarginPct: 20,
    costingMode: 'ABSORPTION' as const,
    monthsInRange: 1,
    reliabilityMinHours: 10,
  };

  it('horas insuficientes → isReliable=false, null en tarifas', () => {
    const r = calculateBusinessMetrics(base);
    expect(r.isReliable).toBe(false);
    expect(r.realHourlyCost).toBeNull();
    expect(r.minimumRate).toBeNull();
    expect(r.unreliableReason).toContain('10 horas');
  });

  it('horas exactamente en umbral → isReliable=true', () => {
    const r = calculateBusinessMetrics({ ...base, totalBillableHours: 10 });
    expect(r.isReliable).toBe(true);
    expect(r.unreliableReason).toBeNull();
  });
});

describe('calculateBusinessMetrics — modelo de absorción', () => {
  const input = {
    totalFixedCosts: 2000,
    totalDirectCosts: 500,
    totalBillableHours: 100,
    plannedCapacityHours: 160,
    targetMarginPct: 20,
    costingMode: 'ABSORPTION' as const,
    monthsInRange: 1,
    reliabilityMinHours: 10,
  };

  it('calcula overheadPerHour correctamente', () => {
    const r = calculateBusinessMetrics(input);
    // 2000 / 160 = 12.5
    expect(r.overheadPerHour).toBe(12.5);
  });

  it('calcula utilización', () => {
    const r = calculateBusinessMetrics(input);
    // 100/160*100 = 62.5
    expect(r.utilizationPct).toBe(62.5);
  });

  it('calcula realHourlyCost y minimumRate', () => {
    const r = calculateBusinessMetrics(input);
    // directCostPerHour = 500/100 = 5
    // realHourlyCost = 12.5 + 5 = 17.5
    // minimumRate = 17.5 * 1.2 = 21
    expect(r.directCostPerHour).toBe(5);
    expect(r.realHourlyCost).toBe(17.5);
    expect(r.minimumRate).toBe(21);
  });

  it('capacityHours escala con meses', () => {
    const r = calculateBusinessMetrics({ ...input, monthsInRange: 3 });
    // capacityHours = 160 * 3 = 480
    expect(r.capacityHours).toBe(480);
    // overheadPerHour = 2000 / 480 ≈ 4.17
    expect(r.overheadPerHour).toBe(round2(2000 / 480));
  });

  it('monthsInRange=0 → clampea a 1', () => {
    const r = calculateBusinessMetrics({ ...input, monthsInRange: 0 });
    expect(r.capacityHours).toBe(160); // min 1 mes
  });
});

describe('calculateBusinessMetrics — modo contribución', () => {
  const input = {
    totalFixedCosts: 2000,
    totalDirectCosts: 500,
    totalBillableHours: 100,
    plannedCapacityHours: 160,
    targetMarginPct: 20,
    costingMode: 'CONTRIBUTION' as const,
    monthsInRange: 1,
    reliabilityMinHours: 10,
  };

  it('CONTRIBUTION ignora overhead → realHourlyCost solo cubre directos', () => {
    const r = calculateBusinessMetrics(input);
    // directCostPerHour = 500/100 = 5
    // realHourlyCost = 0 + 5 = 5
    // minimumRate = 5 * 1.2 = 6
    expect(r.realHourlyCost).toBe(5);
    expect(r.minimumRate).toBe(6);
  });

  it('overhead sigue calculándose aunque no se sume a la tarifa', () => {
    const r = calculateBusinessMetrics(input);
    expect(r.overheadPerHour).toBe(12.5);
  });
});

describe('calculateBusinessMetrics — borde', () => {
  it('capacidad 0 → overheadPerHour=0 y utilizationPct=0', () => {
    const r = calculateBusinessMetrics({
      totalFixedCosts: 2000,
      totalDirectCosts: 100,
      totalBillableHours: 20,
      plannedCapacityHours: 0,
      targetMarginPct: 15,
      costingMode: 'ABSORPTION',
      monthsInRange: 1,
      reliabilityMinHours: 10,
    });
    expect(r.overheadPerHour).toBe(0);
    expect(r.utilizationPct).toBe(0);
    // Con overhead=0 y fiable: realHourlyCost = directCostPerHour
    expect(r.realHourlyCost).toBe(round2(100 / 20)); // 5
  });
});

// ============================================================================
// calculateContractProfitability
// ============================================================================

const contractBase = {
  billingMode: 'FIXED' as const,
  price: 0,
  budgetAmount: 0,
  setupFee: 0,
  hourlyRate: 0,
  partsMarkupPct: 0,
  maintenanceMode: 'NONE' as const,
  maintenanceExtraPct: 0,
  maintenanceFixedAmount: 0,
  productMaintenanceCost: 0,
  activeContractsOfProduct: 1,
  priceIncludesVat: false,
  vatRate: 21,
  monthsInRange: 1,
  startedInRange: true,
  timeEntries: [],
  variableCosts: [],
  nonBillableIssueCost: 0,
  totalMonthlyCosts: 0,
  activeContractsCount: 1,
  costingMode: 'ABSORPTION' as const,
};

describe('calculateContractProfitability — FIXED', () => {
  it('contrato cerrado en rango → ingresos = budgetAmount', () => {
    const r = calculateContractProfitability({ ...contractBase, budgetAmount: 1000 });
    expect(r.recurringRevenue).toBe(1000);
    expect(r.revenue).toBe(1000);
    expect(r.netMargin).toBe(1000);
    expect(r.profitabilityPct).toBe(100);
  });

  it('contrato NO empezó en rango → sin ingresos del presupuesto', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      budgetAmount: 1000,
      startedInRange: false,
    });
    expect(r.recurringRevenue).toBe(0);
    expect(r.revenue).toBe(0);
  });

  it('setup fee solo cuando startedInRange=true', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      budgetAmount: 1000,
      setupFee: 200,
    });
    expect(r.setupRevenue).toBe(200);
    expect(r.revenue).toBe(1200);
  });

  it('budgetAmount con IVA incluido → se descuenta el IVA', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      budgetAmount: 1210,
      priceIncludesVat: true,
      vatRate: 21,
    });
    // 1210 / 1.21 = 1000
    expect(r.recurringRevenue).toBe(1000);
  });
});

describe('calculateContractProfitability — HOURLY', () => {
  it('solo cobran horas facturables; coste incluye todas las horas', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      billingMode: 'HOURLY',
      hourlyRate: 50,
      timeEntries: [
        { durationMin: 120, hourlyCost: 20, isBillable: true }, // 2h billable, €40
        { durationMin: 60, hourlyCost: 20, isBillable: false }, // 1h non-bill, €20
      ],
    });
    expect(r.billableHours).toBe(2);
    expect(r.totalHours).toBe(3);
    expect(r.laborRevenue).toBe(100); // 2 * 50
    expect(r.laborCost).toBe(60); // 3 * 20 (todas las horas cuestan)
    expect(r.revenue).toBe(100);
    expect(r.netMargin).toBe(40); // 100 - 60
  });

  it('tarifa con IVA → se descuenta para revenue neto', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      billingMode: 'HOURLY',
      hourlyRate: 60.5, // 50 * 1.21
      priceIncludesVat: true,
      vatRate: 21,
      timeEntries: [{ durationMin: 60, hourlyCost: 0, isBillable: true }],
    });
    expect(r.laborRevenue).toBe(50); // 60.5 / 1.21 ≈ 50
  });
});

describe('calculateContractProfitability — SUBSCRIPTION', () => {
  it('cuota mensual * meses', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      billingMode: 'SUBSCRIPTION',
      price: 500,
      monthsInRange: 3,
    });
    expect(r.recurringRevenue).toBe(1500);
  });

  it('mantenimiento SHARED: distribuido entre contratos + markup', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      billingMode: 'SUBSCRIPTION',
      price: 500,
      monthsInRange: 3,
      maintenanceMode: 'SHARED',
      maintenanceExtraPct: 10,
      productMaintenanceCost: 300,
      activeContractsOfProduct: 3,
    });
    // shared = 300/3 = 100
    // maintenanceCostInternal = 100 * 3 = 300
    // maintenanceRevenue = 100 * 1.10 * 3 = 330
    expect(r.maintenanceCost).toBe(300);
    expect(r.maintenanceRevenue).toBe(330);
    expect(r.revenue).toBe(1500 + 330);
  });

  it('mantenimiento CUSTOM: importe fijo * meses (neto)', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      billingMode: 'SUBSCRIPTION',
      price: 0,
      monthsInRange: 2,
      maintenanceMode: 'CUSTOM',
      maintenanceFixedAmount: 100,
      productMaintenanceCost: 80,
      activeContractsOfProduct: 1,
    });
    // maintenanceRevenue = toNet(100) * 2 = 100 * 2 = 200 (priceIncludesVat=false)
    expect(r.maintenanceRevenue).toBe(200);
  });
});

describe('calculateContractProfitability — HYBRID', () => {
  it('suma presupuesto + horas facturables', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      billingMode: 'HYBRID',
      budgetAmount: 1000,
      hourlyRate: 50,
      startedInRange: true,
      timeEntries: [{ durationMin: 120, hourlyCost: 0, isBillable: true }],
    });
    expect(r.recurringRevenue).toBe(1000);
    expect(r.laborRevenue).toBe(100); // 2h * 50
    expect(r.revenue).toBe(1100);
  });
});

describe('calculateContractProfitability — costes', () => {
  it('costes variables se suman a directCost', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      budgetAmount: 1000,
      variableCosts: [
        { amount: 50, priceIncludesVat: true, quantity: 2, markupPct: 0 },
      ],
    });
    expect(r.partsCost).toBe(100); // 50 * 2
    expect(r.partsRevenue).toBe(100);
    expect(r.directCost).toBe(100);
  });

  it('issues no facturables se suman como issueCost', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      budgetAmount: 500,
      nonBillableIssueCost: 80,
    });
    expect(r.issueCost).toBe(80);
    expect(r.directCost).toBe(80);
    expect(r.netMargin).toBe(420); // 500 - 80
  });

  it('costes indirectos en modo ABSORPTION', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      budgetAmount: 1000,
      totalMonthlyCosts: 600,
      activeContractsCount: 3,
      costingMode: 'ABSORPTION',
    });
    // indirectCost = 600 / 3 = 200
    expect(r.indirectCost).toBe(200);
    expect(r.netMargin).toBe(800); // 1000 - 200
  });

  it('costes indirectos en modo CONTRIBUTION → 0', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      budgetAmount: 1000,
      totalMonthlyCosts: 600,
      activeContractsCount: 3,
      costingMode: 'CONTRIBUTION',
    });
    expect(r.indirectCost).toBe(0);
    expect(r.netMargin).toBe(1000);
  });
});

describe('calculateContractProfitability — activeContractsCount=0 (sin división por cero)', () => {
  it('activeContractsCount=0 → indirectCost=0', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      budgetAmount: 500,
      totalMonthlyCosts: 1000,
      activeContractsCount: 0,
    });
    expect(r.indirectCost).toBe(0);
  });
});

describe('calculateContractProfitability — profitabilityPct borde', () => {
  it('revenue=0 → profitabilityPct=0 (sin NaN)', () => {
    const r = calculateContractProfitability({ ...contractBase });
    expect(r.profitabilityPct).toBe(0);
    expect(Number.isNaN(r.profitabilityPct)).toBe(false);
  });

  it('margen negativo → profitabilityPct negativo', () => {
    const r = calculateContractProfitability({
      ...contractBase,
      budgetAmount: 100,
      nonBillableIssueCost: 200,
    });
    expect(r.netMargin).toBe(-100);
    expect(r.profitabilityPct).toBeLessThan(0);
  });
});

// ============================================================================
// calculateProjectProfitability (legacy)
// ============================================================================

describe('calculateProjectProfitability (legacy)', () => {
  it('FIXED: revenue = budgetAmount + partsRevenue', () => {
    const r = calculateProjectProfitability({
      billingMode: 'FIXED',
      budgetAmount: 1000,
      timeEntries: [],
      variableCosts: [],
      totalFixedCostsMonthly: 0,
      activeProjectCount: 1,
    });
    expect(r.revenue).toBe(1000);
    expect(r.netMargin).toBe(1000);
  });

  it('HOURLY: revenue = laborRevenue + partsRevenue', () => {
    const r = calculateProjectProfitability({
      billingMode: 'HOURLY',
      budgetAmount: 0,
      hourlyRate: 40,
      timeEntries: [{ durationMin: 60, hourlyCost: 15, isBillable: true }],
      variableCosts: [],
      totalFixedCostsMonthly: 0,
      activeProjectCount: 1,
    });
    expect(r.laborRevenue).toBe(40);
    expect(r.laborCost).toBe(15);
    expect(r.revenue).toBe(40);
  });

  it('sin proyectos activos → indirectCost=0 (sin división por cero)', () => {
    const r = calculateProjectProfitability({
      budgetAmount: 500,
      timeEntries: [],
      variableCosts: [],
      totalFixedCostsMonthly: 1000,
      activeProjectCount: 0,
    });
    expect(r.indirectCost).toBe(0);
  });

  it('modo SUBSCRIPTION (legacy): revenue = budgetAmount + partsRevenue', () => {
    const r = calculateProjectProfitability({
      billingMode: 'SUBSCRIPTION',
      budgetAmount: 200,
      timeEntries: [],
      variableCosts: [],
      totalFixedCostsMonthly: 0,
      activeProjectCount: 1,
    });
    expect(r.revenue).toBe(200);
  });
});
