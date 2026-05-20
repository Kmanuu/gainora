import { describe, it, expect } from 'vitest';
import {
  round2,
  normalizeToMonthly,
  calculatePartBreakdown,
  calculateSharedMaintenance,
  calculateContractProfitability,
  calculateBusinessMetrics,
  type ContractProfitabilityInput,
  type BusinessMetricsInput,
} from './profitability.js';

// ============================================================================
// round2
// ============================================================================
describe('round2', () => {
  it('redondea a 2 decimales', () => {
    expect(round2(1.234)).toBe(1.23);
    expect(round2(1.235)).toBe(1.24);
    expect(round2(1.236)).toBe(1.24);
  });

  it('respeta enteros y números sin decimales', () => {
    expect(round2(100)).toBe(100);
    expect(round2(0)).toBe(0);
    expect(round2(99.99)).toBe(99.99);
  });

  it('maneja negativos correctamente', () => {
    expect(round2(-1.234)).toBe(-1.23);
    expect(round2(-1.236)).toBe(-1.24);
  });

  it('mitiga errores de punto flotante', () => {
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });
});

// ============================================================================
// normalizeToMonthly
// ============================================================================
describe('normalizeToMonthly', () => {
  it('MONTHLY: devuelve el mismo importe', () => {
    expect(normalizeToMonthly(300, 'MONTHLY')).toBe(300);
  });

  it('QUARTERLY: divide entre 3', () => {
    expect(normalizeToMonthly(300, 'QUARTERLY')).toBe(100);
  });

  it('YEARLY: divide entre 12', () => {
    expect(normalizeToMonthly(1200, 'YEARLY')).toBe(100);
  });

  it('redondea a 2 decimales', () => {
    expect(normalizeToMonthly(10, 'QUARTERLY')).toBe(3.33);
    expect(normalizeToMonthly(10, 'YEARLY')).toBe(0.83);
  });
});

// ============================================================================
// calculatePartBreakdown
// ============================================================================
describe('calculatePartBreakdown', () => {
  it('precio sin IVA, sin margen, cantidad 1', () => {
    const r = calculatePartBreakdown({ amount: 100, priceIncludesVat: false, vatRate: 21 });
    expect(r.realCost).toBe(121); // 100 * 1.21
    expect(r.clientPrice).toBe(121); // sin margen
  });

  it('precio con IVA incluido', () => {
    const r = calculatePartBreakdown({ amount: 121, priceIncludesVat: true, vatRate: 21 });
    expect(r.realCost).toBe(121);
    expect(r.clientPrice).toBe(121);
  });

  it('cantidad > 1', () => {
    const r = calculatePartBreakdown({
      amount: 50,
      priceIncludesVat: false,
      vatRate: 21,
      quantity: 3,
    });
    expect(r.realCost).toBe(181.5); // 50 * 1.21 * 3 = 181.5
    expect(r.clientPrice).toBe(181.5);
  });

  it('markup positivo incrementa clientPrice', () => {
    const r = calculatePartBreakdown(
      { amount: 100, priceIncludesVat: true, vatRate: 21 },
      20, // 20% markup
    );
    expect(r.realCost).toBe(100);
    expect(r.clientPrice).toBe(120); // 100 * 1.20
  });

  it('markup en el propio part sobreescribe el default', () => {
    const r = calculatePartBreakdown(
      { amount: 100, priceIncludesVat: true, markupPct: 10 },
      50, // default markup ignorado
    );
    expect(r.clientPrice).toBe(110);
  });

  it('valores por defecto: vatRate=21, quantity=1, markup=0', () => {
    const r = calculatePartBreakdown({ amount: 100 });
    expect(r.realCost).toBe(121);
    expect(r.clientPrice).toBe(121);
  });
});

// ============================================================================
// calculateSharedMaintenance
// ============================================================================
describe('calculateSharedMaintenance', () => {
  it('1 contrato recibe el coste completo', () => {
    expect(calculateSharedMaintenance(120, 1)).toBe(120);
  });

  it('2 contratos reparten a partes iguales', () => {
    expect(calculateSharedMaintenance(120, 2)).toBe(60);
  });

  it('3 contratos: redondea a 2 decimales', () => {
    expect(calculateSharedMaintenance(100, 3)).toBe(33.33);
  });

  it('0 contratos se trata como 1 (no divide por cero)', () => {
    expect(calculateSharedMaintenance(120, 0)).toBe(120);
  });
});

// ============================================================================
// calculateContractProfitability — helper para input mínimo
// ============================================================================

function baseInput(overrides: Partial<ContractProfitabilityInput> = {}): ContractProfitabilityInput {
  return {
    billingMode: 'SUBSCRIPTION',
    price: 100,
    budgetAmount: 0,
    setupFee: 0,
    hourlyRate: 0,
    partsMarkupPct: 0,
    maintenanceMode: 'NONE',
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
    costingMode: 'ABSORPTION',
    ...overrides,
  };
}

// ============================================================================
// SUBSCRIPTION
// ============================================================================
describe('calculateContractProfitability — SUBSCRIPTION', () => {
  it('cuota mensual sin tiempo ni costes', () => {
    const r = calculateContractProfitability(baseInput({ price: 100, monthsInRange: 1 }));
    expect(r.recurringRevenue).toBe(100);
    expect(r.revenue).toBe(100);
    expect(r.directCost).toBe(0);
    expect(r.netMargin).toBe(100);
    expect(r.profitabilityPct).toBe(100);
  });

  it('precio con IVA incluido → neto correcto', () => {
    const r = calculateContractProfitability(
      baseInput({ price: 121, priceIncludesVat: true, vatRate: 21 }),
    );
    expect(r.recurringRevenue).toBe(100); // 121 / 1.21 = 100
    expect(r.revenue).toBe(100);
  });

  it('3 meses: multiplica por monthsInRange', () => {
    const r = calculateContractProfitability(baseInput({ price: 100, monthsInRange: 3 }));
    expect(r.recurringRevenue).toBe(300);
  });

  it('mano de obra: laborCost y totalHours calculados', () => {
    const r = calculateContractProfitability(
      baseInput({
        timeEntries: [
          { durationMin: 120, hourlyCost: 30, isBillable: true },
          { durationMin: 60, hourlyCost: 30, isBillable: false },
        ],
      }),
    );
    expect(r.totalHours).toBe(3); // 180 min / 60
    expect(r.billableHours).toBe(2); // 120 min / 60
    expect(r.laborCost).toBe(90); // 3h * 30€
  });

  it('costes indirectos ABSORPTION: se reparten entre contratos activos', () => {
    const r = calculateContractProfitability(
      baseInput({
        totalMonthlyCosts: 300,
        activeContractsCount: 3,
        costingMode: 'ABSORPTION',
        monthsInRange: 1,
      }),
    );
    expect(r.indirectCost).toBe(100); // 300 / 3
  });

  it('costes indirectos CONTRIBUTION: siempre cero', () => {
    const r = calculateContractProfitability(
      baseInput({
        totalMonthlyCosts: 300,
        activeContractsCount: 1,
        costingMode: 'CONTRIBUTION',
      }),
    );
    expect(r.indirectCost).toBe(0);
  });

  it('mantenimiento SHARED: maintenanceRevenue incluye markup, maintenanceCost neto', () => {
    const r = calculateContractProfitability(
      baseInput({
        maintenanceMode: 'SHARED',
        maintenanceExtraPct: 20,
        productMaintenanceCost: 60,
        activeContractsOfProduct: 2,
        monthsInRange: 1,
      }),
    );
    // shared = 60/2 = 30
    // maintenanceCost = 30 * 1 mes = 30
    // maintenanceRevenue = 30 * 1.20 * 1 = 36
    expect(r.maintenanceCost).toBe(30);
    expect(r.maintenanceRevenue).toBe(36);
  });

  it('mantenimiento CUSTOM: importe fijo mensual', () => {
    const r = calculateContractProfitability(
      baseInput({
        maintenanceMode: 'CUSTOM',
        maintenanceFixedAmount: 50, // neto (priceIncludesVat=false)
        productMaintenanceCost: 30,
        monthsInRange: 2,
      }),
    );
    // maintenanceRevenue = 50 * 2 = 100
    expect(r.maintenanceRevenue).toBe(100);
  });

  it('issue no facturable suma a issueCost y reduce margen', () => {
    const r = calculateContractProfitability(
      baseInput({ price: 100, nonBillableIssueCost: 25 }),
    );
    expect(r.issueCost).toBe(25);
    expect(r.netMargin).toBe(75);
  });

  it('piezas: partsCost con IVA, partsRevenue con markup', () => {
    const r = calculateContractProfitability(
      baseInput({
        price: 0,
        partsMarkupPct: 10,
        variableCosts: [{ amount: 100, priceIncludesVat: true, vatRate: 21, quantity: 1 }],
      }),
    );
    expect(r.partsCost).toBe(100); // precio incluye IVA, coste real = 100
    expect(r.partsRevenue).toBe(110); // 100 * 1.10
  });
});

// ============================================================================
// FIXED
// ============================================================================
describe('calculateContractProfitability — FIXED', () => {
  it('startedInRange=true: reconoce el presupuesto completo', () => {
    const r = calculateContractProfitability(
      baseInput({ billingMode: 'FIXED', budgetAmount: 1000, startedInRange: true }),
    );
    expect(r.recurringRevenue).toBe(1000);
    expect(r.revenue).toBe(1000);
  });

  it('startedInRange=false: revenue 0 (no iniciado en el rango)', () => {
    const r = calculateContractProfitability(
      baseInput({ billingMode: 'FIXED', budgetAmount: 1000, startedInRange: false }),
    );
    expect(r.recurringRevenue).toBe(0);
    expect(r.revenue).toBe(0);
  });

  it('setup fee se suma solo si startedInRange=true', () => {
    const r = calculateContractProfitability(
      baseInput({
        billingMode: 'FIXED',
        budgetAmount: 1000,
        setupFee: 200,
        startedInRange: true,
      }),
    );
    expect(r.setupRevenue).toBe(200);
    expect(r.revenue).toBe(1200);
  });

  it('setup fee 0 si startedInRange=false', () => {
    const r = calculateContractProfitability(
      baseInput({
        billingMode: 'FIXED',
        budgetAmount: 1000,
        setupFee: 200,
        startedInRange: false,
      }),
    );
    expect(r.setupRevenue).toBe(0);
  });
});

// ============================================================================
// HOURLY
// ============================================================================
describe('calculateContractProfitability — HOURLY', () => {
  it('solo horas facturables generan ingreso', () => {
    const r = calculateContractProfitability(
      baseInput({
        billingMode: 'HOURLY',
        hourlyRate: 50,
        timeEntries: [
          { durationMin: 120, hourlyCost: 20, isBillable: true },
          { durationMin: 60, hourlyCost: 20, isBillable: false }, // no facturable
        ],
      }),
    );
    // laborRevenue = 2h * 50€ = 100
    expect(r.laborRevenue).toBe(100);
    // laborCost = (2+1)h * 20€ = 60
    expect(r.laborCost).toBe(60);
    expect(r.totalHours).toBe(3);
    expect(r.billableHours).toBe(2);
  });

  it('tarifa con IVA incluido se convierte a neto', () => {
    const r = calculateContractProfitability(
      baseInput({
        billingMode: 'HOURLY',
        hourlyRate: 60.5, // 50€ neto con IVA 21%
        priceIncludesVat: true,
        vatRate: 21,
        timeEntries: [{ durationMin: 60, hourlyCost: 0, isBillable: true }],
      }),
    );
    // 60.5 / 1.21 ≈ 50
    expect(r.laborRevenue).toBe(50);
  });
});

// ============================================================================
// HYBRID
// ============================================================================
describe('calculateContractProfitability — HYBRID', () => {
  it('combina presupuesto cerrado + horas facturables', () => {
    const r = calculateContractProfitability(
      baseInput({
        billingMode: 'HYBRID',
        budgetAmount: 500,
        hourlyRate: 40,
        startedInRange: true,
        timeEntries: [{ durationMin: 120, hourlyCost: 20, isBillable: true }],
      }),
    );
    expect(r.recurringRevenue).toBe(500); // budget
    expect(r.laborRevenue).toBe(80); // 2h * 40€
    expect(r.revenue).toBe(580);
  });
});

// ============================================================================
// calculateBusinessMetrics
// ============================================================================
describe('calculateBusinessMetrics', () => {
  function baseMetrics(overrides: Partial<BusinessMetricsInput> = {}): BusinessMetricsInput {
    return {
      totalFixedCosts: 1000,
      totalDirectCosts: 500,
      totalBillableHours: 20,
      plannedCapacityHours: 160,
      targetMarginPct: 30,
      costingMode: 'ABSORPTION',
      monthsInRange: 1,
      reliabilityMinHours: 5,
      ...overrides,
    };
  }

  it('modo ABSORPTION: realHourlyCost = overhead + directo', () => {
    const r = calculateBusinessMetrics(baseMetrics());
    // capacityHours = 160 * 1 = 160
    // overheadPerHour = 1000 / 160 = 6.25
    // directCostPerHour = 500 / 20 = 25
    // realHourlyCost = 6.25 + 25 = 31.25
    expect(r.overheadPerHour).toBe(6.25);
    expect(r.directCostPerHour).toBe(25);
    expect(r.realHourlyCost).toBe(31.25);
    expect(r.isReliable).toBe(true);
  });

  it('minimumRate incorpora el margen objetivo', () => {
    const r = calculateBusinessMetrics(baseMetrics({ targetMarginPct: 30 }));
    // minimumRate = 31.25 * 1.30 = 40.625 → round2 = 40.63
    expect(r.minimumRate).toBe(40.63);
  });

  it('modo CONTRIBUTION: overhead no se suma a realHourlyCost', () => {
    const r = calculateBusinessMetrics(baseMetrics({ costingMode: 'CONTRIBUTION' }));
    expect(r.realHourlyCost).toBe(25); // solo directo
    expect(r.overheadPerHour).toBe(6.25); // se calcula de todos modos
  });

  it('utilizationPct: porcentaje de uso de capacidad', () => {
    const r = calculateBusinessMetrics(
      baseMetrics({ totalBillableHours: 80, plannedCapacityHours: 160 }),
    );
    expect(r.utilizationPct).toBe(50);
  });

  it('capacityHours escala con monthsInRange', () => {
    const r = calculateBusinessMetrics(
      baseMetrics({ plannedCapacityHours: 160, monthsInRange: 3 }),
    );
    expect(r.capacityHours).toBe(480); // 160 * 3
  });

  it('no fiable: menos horas que el umbral devuelve null', () => {
    const r = calculateBusinessMetrics(
      baseMetrics({ totalBillableHours: 2, reliabilityMinHours: 5 }),
    );
    expect(r.isReliable).toBe(false);
    expect(r.realHourlyCost).toBeNull();
    expect(r.minimumRate).toBeNull();
    expect(r.unreliableReason).toContain('5');
  });

  it('justo en el umbral: fiable', () => {
    const r = calculateBusinessMetrics(
      baseMetrics({ totalBillableHours: 5, reliabilityMinHours: 5 }),
    );
    expect(r.isReliable).toBe(true);
    expect(r.realHourlyCost).not.toBeNull();
  });

  it('sin capacidad planificada: overheadPerHour es 0', () => {
    const r = calculateBusinessMetrics(baseMetrics({ plannedCapacityHours: 0 }));
    expect(r.overheadPerHour).toBe(0);
  });
});
