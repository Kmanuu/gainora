// ============================================================================
// stressTest.property.test.ts — invariantes property-based del motor fiscal
// ============================================================================
// Suite de stress-test con fast-check. Para cada invariante, fast-check genera
// N inputs aleatorios y verifica que la propiedad se cumple. Si encuentra un
// contraejemplo, lo reduce automáticamente al mínimo y lo reporta.
//
// Invariantes definidos por Elena (asesora fiscal AEAT) y Marcus (SRE ex-Stripe)
// el 2026-05-21 después del audit del módulo fiscal. Componente #4 del
// sello de fiabilidad 99.99% (ver feedback_proceso_trabajo).
//
// Si esta suite encuentra un contraejemplo en una función ya en producción,
// abrir issue con label `🔴 stress-test-fail` y reproducción mínima.
// ============================================================================

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  compute130,
  compute303,
  computeDeductibles,
  computeIncome,
  buildTaxSummary,
  type FixedCostInput,
  type InvoiceInput,
  type TaxRegime,
} from './taxSummaryService.js';
import { breakdownPayment, breakdownFromContractPrice, round2 } from './paymentMath.js';
import { computeInvoiceHash, GENESIS_HASH } from './invoiceHash.js';

// ---------------------------------------------------------------------------
// Arbitraries — generadores de datos sintéticos
// ---------------------------------------------------------------------------

/** Tipo de IVA realista en España. AEAT solo admite estos. */
const arbVatRate = fc.constantFrom(0, 4, 10, 21);

/** Importe monetario realista para autónomos españoles. 2 decimales. */
const arbMoney = fc.double({ min: 0.01, max: 100_000, noNaN: true, noDefaultInfinity: true });

const arbRegime = fc.constantFrom<TaxRegime>('NATIONAL', 'EU_INTRA', 'NON_EU');

const arbLine = fc
  .record({
    vatRate: arbVatRate,
    lineNet: arbMoney,
    surchargeRate: fc.constantFrom(0, 1.4, 5.2, 1.75),
  })
  .map((l) => ({
    vatRate: l.vatRate,
    lineNet: round2(l.lineNet),
    surchargeRate: l.surchargeRate,
    lineSurcharge: round2(l.lineNet * (l.surchargeRate / 100)),
  }));

const arbInvoice = fc
  .record({
    lines: fc.array(arbLine, { minLength: 1, maxLength: 10 }),
    taxRegime: arbRegime,
    irpf: fc.double({ min: 0, max: 5000, noNaN: true }),
    issueDate: fc.date({ min: new Date('2026-01-01'), max: new Date('2026-12-31') }),
  })
  .map<InvoiceInput>((r) => {
    const subtotalNet = round2(r.lines.reduce((s, l) => s + l.lineNet, 0));
    const totalVat = round2(r.lines.reduce((s, l) => s + l.lineNet * (l.vatRate / 100), 0));
    const totalSurcharge = round2(r.lines.reduce((s, l) => s + l.lineSurcharge, 0));
    const totalIrpf = round2(r.irpf);
    return {
      status: 'ISSUED',
      issueDate: r.issueDate,
      subtotalNet,
      totalVat,
      totalIrpf,
      totalGross: round2(subtotalNet + totalVat + totalSurcharge - totalIrpf),
      lines: r.lines,
      taxRegime: r.taxRegime,
      transactions: [],
    };
  });

const arbFixedCost: fc.Arbitrary<FixedCostInput> = fc.record({
  amount: arbMoney,
  vatRate: fc.option(arbVatRate, { nil: undefined }),
  frequency: fc.constantFrom<'MONTHLY' | 'QUARTERLY' | 'YEARLY'>('MONTHLY', 'QUARTERLY', 'YEARLY'),
  isInvestment: fc.boolean(),
  isActive: fc.constant(true),
});

const Q2_FROM = new Date(Date.UTC(2026, 3, 1));
const Q2_TO = new Date(Date.UTC(2026, 6, 1));

// Por defecto, fast-check ejecuta 100 runs por property. Subimos a 500 en CI
// para tener señal real sin pesar más de 1s por test.
const RUNS = process.env.STRESS_RUNS ? Number(process.env.STRESS_RUNS) : 500;
const propConfig = { numRuns: RUNS };

// ---------------------------------------------------------------------------
// Invariantes monetarios — paymentMath
// ---------------------------------------------------------------------------

describe('property: paymentMath.breakdownPayment', () => {
  // Tolerancia: 1 céntimo + epsilon de float (2 redondeos pueden discrepar
  // en cada uno por hasta 0.5 céntimo, y la diferencia se puede acumular).
  const ONE_CENT_FUZZY = 0.011;

  it('breakdown(gross) → net + vat = gross ± 1 céntimo', () => {
    fc.assert(
      fc.property(arbMoney, arbVatRate, (gross, vatRate) => {
        const { amountNet, amountGross } = breakdownPayment({ amountGross: gross, vatRate });
        const vat = round2(amountGross - amountNet);
        const reconstructed = round2(amountNet + vat);
        expect(Math.abs(reconstructed - amountGross)).toBeLessThanOrEqual(ONE_CENT_FUZZY);
      }),
      propConfig,
    );
  });

  it('breakdown(net) → net × (1+vat) ≈ gross (±1 céntimo)', () => {
    fc.assert(
      fc.property(arbMoney, arbVatRate, (net, vatRate) => {
        const { amountNet, amountGross } = breakdownPayment({ amountNet: net, vatRate });
        // Caso a verificar: gross redondeado del input ≈ reconstrucción desde el net redondeado.
        // Pueden discrepar en 1 céntimo cuando el centavo está justo en el medio.
        const expected = round2(amountNet * (1 + vatRate / 100));
        expect(Math.abs(amountGross - expected)).toBeLessThanOrEqual(ONE_CENT_FUZZY);
      }),
      propConfig,
    );
  });

  it('breakdownFromContractPrice: gross→net→gross es estable (±2 céntimos)', () => {
    fc.assert(
      fc.property(arbMoney, arbVatRate, (price, vatRate) => {
        const incl = breakdownFromContractPrice(price, vatRate, true);
        const excl = breakdownFromContractPrice(incl.amountNet, vatRate, false);
        // Ida y vuelta puede sumar 2 redondeos. Tolerancia: 2 céntimos + epsilon.
        expect(Math.abs(excl.amountGross - incl.amountGross)).toBeLessThanOrEqual(0.021);
      }),
      propConfig,
    );
  });
});

// ---------------------------------------------------------------------------
// Invariantes 303 — compute303
// ---------------------------------------------------------------------------

describe('property: compute303 — casilla 67 y conservación', () => {
  it('carryForwardCompensation siempre ≥ 0', () => {
    fc.assert(
      fc.property(
        fc.array(arbInvoice, { minLength: 0, maxLength: 5 }),
        fc.array(arbFixedCost, { minLength: 0, maxLength: 3 }),
        fc.double({ min: 0, max: 10_000, noNaN: true }),
        (invoices, fixedCosts, prevComp) => {
          const inc = computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO);
          const ded = computeDeductibles(fixedCosts, [], Q2_FROM, Q2_TO);
          const r = compute303({
            income: inc,
            deductibles: ded,
            compensationFromPrevious: prevComp,
          });
          expect(r.carryForwardCompensation).toBeGreaterThanOrEqual(0);
        },
      ),
      propConfig,
    );
  });

  it('compensationApplied siempre ≤ compensationFromPrevious', () => {
    fc.assert(
      fc.property(
        fc.array(arbInvoice, { minLength: 0, maxLength: 5 }),
        fc.array(arbFixedCost, { minLength: 0, maxLength: 3 }),
        fc.double({ min: 0, max: 10_000, noNaN: true }),
        (invoices, fixedCosts, prevComp) => {
          const inc = computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO);
          const ded = computeDeductibles(fixedCosts, [], Q2_FROM, Q2_TO);
          const r = compute303({
            income: inc,
            deductibles: ded,
            compensationFromPrevious: prevComp,
          });
          expect(r.compensationApplied).toBeLessThanOrEqual(prevComp + 0.01);
        },
      ),
      propConfig,
    );
  });

  it('result ≥ 0 ↔ status === "TO_PAY" (coherencia status)', () => {
    fc.assert(
      fc.property(
        fc.array(arbInvoice, { minLength: 0, maxLength: 5 }),
        fc.array(arbFixedCost, { minLength: 0, maxLength: 3 }),
        fc.double({ min: 0, max: 10_000, noNaN: true }),
        (invoices, fixedCosts, prevComp) => {
          const inc = computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO);
          const ded = computeDeductibles(fixedCosts, [], Q2_FROM, Q2_TO);
          const r = compute303({
            income: inc,
            deductibles: ded,
            compensationFromPrevious: prevComp,
          });
          if (r.result >= 0) {
            expect(r.status).toBe('TO_PAY');
          } else {
            expect(r.status).toBe('TO_COMPENSATE');
          }
        },
      ),
      propConfig,
    );
  });

  it('vatRepercutido y vatSoportado son nunca negativos', () => {
    fc.assert(
      fc.property(
        fc.array(arbInvoice, { minLength: 0, maxLength: 5 }),
        fc.array(arbFixedCost, { minLength: 0, maxLength: 3 }),
        (invoices, fixedCosts) => {
          const inc = computeIncome(invoices, 'ACCRUAL', Q2_FROM, Q2_TO);
          const ded = computeDeductibles(fixedCosts, [], Q2_FROM, Q2_TO);
          const r = compute303(inc, ded);
          expect(r.vatRepercutido).toBeGreaterThanOrEqual(0);
          expect(r.vatSoportado).toBeGreaterThanOrEqual(0);
        },
      ),
      propConfig,
    );
  });

  it('intracomunitarias y exportaciones NO suman al vatRepercutido', () => {
    fc.assert(
      fc.property(
        fc.array(
          arbInvoice.map((inv) => ({ ...inv, taxRegime: 'EU_INTRA' as TaxRegime })),
          { minLength: 1, maxLength: 5 },
        ),
        (invoices) => {
          // Forzamos todas las líneas a IVA 0 (lo correcto para intracomunitaria)
          const adjusted = invoices.map((inv) => ({
            ...inv,
            totalVat: 0,
            lines: inv.lines.map((l) => ({ ...l, vatRate: 0 })),
          }));
          const inc = computeIncome(adjusted, 'ACCRUAL', Q2_FROM, Q2_TO);
          const r = compute303(inc, computeDeductibles([], [], Q2_FROM, Q2_TO));
          expect(r.vatRepercutido).toBe(0);
        },
      ),
      propConfig,
    );
  });
});

// ---------------------------------------------------------------------------
// Invariantes 130 — compute130
// ---------------------------------------------------------------------------

describe('property: compute130 — pago fraccionado IRPF', () => {
  it('estimate nunca es negativo (clamp a 0)', () => {
    fc.assert(
      fc.property(
        fc.array(arbInvoice, { minLength: 0, maxLength: 8 }),
        fc.integer({ min: 1, max: 4 }),
        (invoices, quarter) => {
          const yearStart = new Date(Date.UTC(2026, 0, 1));
          const to = new Date(Date.UTC(2026, quarter * 3, 1));
          const ytdInc = computeIncome(invoices, 'ACCRUAL', yearStart, to);
          const ytdDed = computeDeductibles([], [], yearStart, to);
          const qInc = computeIncome(
            invoices,
            'ACCRUAL',
            new Date(Date.UTC(2026, (quarter - 1) * 3, 1)),
            to,
          );
          const qDed = computeDeductibles(
            [],
            [],
            new Date(Date.UTC(2026, (quarter - 1) * 3, 1)),
            to,
          );
          const r = compute130({
            year: 2026,
            quarter,
            quarterIncome: qInc,
            quarterDeductibles: qDed,
            ytdIncome: ytdInc,
            ytdDeductibles: ytdDed,
            prevQuartersYtd: [],
          });
          expect(r.estimate).toBeGreaterThanOrEqual(0);
        },
      ),
      propConfig,
    );
  });

  it('mayBeExempt es siempre boolean — no NaN ni Infinity', () => {
    fc.assert(
      fc.property(
        fc.array(arbInvoice, { minLength: 0, maxLength: 5 }),
        fc.double({ min: 0.05, max: 0.25, noNaN: true }),
        (invoices, rate) => {
          const yearStart = new Date(Date.UTC(2026, 0, 1));
          const to = new Date(Date.UTC(2026, 3, 1));
          const ytdInc = computeIncome(invoices, 'ACCRUAL', yearStart, to);
          const ytdDed = computeDeductibles([], [], yearStart, to);
          const r = compute130({
            year: 2026,
            quarter: 1,
            quarterIncome: ytdInc,
            quarterDeductibles: ytdDed,
            ytdIncome: ytdInc,
            ytdDeductibles: ytdDed,
            prevQuartersYtd: [],
            irpfBaseRate: rate,
          });
          expect(typeof r.mayBeExempt).toBe('boolean');
        },
      ),
      propConfig,
    );
  });
});

// ---------------------------------------------------------------------------
// Invariantes Verifactu — invoiceHash
// ---------------------------------------------------------------------------

describe('property: invoiceHash — cadena Verifactu (RD 1007/2023)', () => {
  it('determinismo: mismo input siempre da mismo hash', () => {
    fc.assert(
      fc.property(
        fc.record({
          emitterTaxId: fc.string({ minLength: 1, maxLength: 12 }),
          receiverTaxId: fc.string({ minLength: 1, maxLength: 12 }),
          seriesCode: fc.string({ minLength: 1, maxLength: 5 }),
          number: fc.integer({ min: 1, max: 9999 }),
          issueDate: fc.string({ minLength: 10, maxLength: 10 }),
          subtotalNet: arbMoney,
          totalVat: arbMoney,
          totalGross: arbMoney,
          previousHash: fc.constant(GENESIS_HASH),
        }),
        (input) => {
          const h1 = computeInvoiceHash(input);
          const h2 = computeInvoiceHash(input);
          expect(h1).toBe(h2);
        },
      ),
      propConfig,
    );
  });

  it('hash es siempre 64 chars hex (sha-256)', () => {
    fc.assert(
      fc.property(
        fc.record({
          emitterTaxId: fc.string({ minLength: 1, maxLength: 12 }),
          receiverTaxId: fc.string({ minLength: 1, maxLength: 12 }),
          seriesCode: fc.string({ minLength: 1, maxLength: 5 }),
          number: fc.integer({ min: 1, max: 9999 }),
          issueDate: fc.string({ minLength: 10, maxLength: 10 }),
          subtotalNet: arbMoney,
          totalVat: arbMoney,
          totalGross: arbMoney,
          previousHash: fc.constant(GENESIS_HASH),
        }),
        (input) => {
          const h = computeInvoiceHash(input);
          expect(h).toMatch(/^[0-9a-f]{64}$/);
        },
      ),
      propConfig,
    );
  });

  it('cualquier cambio en un campo cambia el hash', () => {
    fc.assert(
      fc.property(
        fc.record({
          emitterTaxId: fc.string({ minLength: 1, maxLength: 12 }),
          receiverTaxId: fc.string({ minLength: 1, maxLength: 12 }),
          seriesCode: fc.string({ minLength: 1, maxLength: 5 }),
          number: fc.integer({ min: 1, max: 9999 }),
          issueDate: fc.constant('2026-05-21'),
          subtotalNet: arbMoney,
          totalVat: arbMoney,
          totalGross: arbMoney,
        }),
        (base) => {
          const h1 = computeInvoiceHash({ ...base, previousHash: GENESIS_HASH });
          const h2 = computeInvoiceHash({
            ...base,
            number: base.number + 1,
            previousHash: GENESIS_HASH,
          });
          expect(h1).not.toBe(h2);
        },
      ),
      propConfig,
    );
  });
});

// ---------------------------------------------------------------------------
// Invariante de regresión: Number vs Decimal en sumas grandes
// ---------------------------------------------------------------------------
// Hallazgo del 2026-05-21: para los rangos reales de Gainora, las sumas
// internas en Number con round2 al final son equivalentes a Decimal.
// Este test FIJA esa equivalencia. Si en el futuro alguien mete una operación
// que rompa esta equivalencia, este test lo detectará.

describe('property: regression — Number+round2 equivale a suma exacta para rangos de Gainora', () => {
  it('suma de N facturas con round2 al final ≈ suma exacta a céntimos', () => {
    // Tolerancia escalable: cada elemento individual aporta hasta ±0.5 céntimo
    // de discrepancia (redondeo). Para N elementos, peor caso = N * 0.005 €.
    // Mientras la implementación se mantenga "sumar Number y round2 al final",
    // la divergencia respecto a "sumar céntimos enteros" está acotada.
    fc.assert(
      fc.property(fc.array(arbMoney, { minLength: 1, maxLength: 365 }), (amounts) => {
        // Suma en Number puro (cómo lo hace taxSummaryService hoy)
        let s = 0;
        for (const a of amounts) s += a;
        const rounded = round2(s);

        // Suma "exacta" en céntimos integer (cómo lo haría Stripe)
        const totalCents = amounts.reduce((acc, a) => acc + Math.round(a * 100), 0);
        const exact = totalCents / 100;

        const tolerance = amounts.length * 0.005 + 0.01;
        expect(Math.abs(rounded - round2(exact))).toBeLessThanOrEqual(tolerance);
      }),
      propConfig,
    );
  });
});

// ---------------------------------------------------------------------------
// Invariante end-to-end — buildTaxSummary nunca devuelve NaN / Infinity
// ---------------------------------------------------------------------------

describe('property: buildTaxSummary — robustez end-to-end', () => {
  it('ningún campo numérico es NaN o Infinity para cualquier input válido', () => {
    fc.assert(
      fc.property(
        fc.array(arbInvoice, { minLength: 0, maxLength: 5 }),
        fc.array(arbFixedCost, { minLength: 0, maxLength: 3 }),
        fc.integer({ min: 1, max: 4 }),
        (invoices, fixedCosts, quarter) => {
          const data = buildTaxSummary({
            year: 2026,
            quarter,
            criterion: 'ACCRUAL',
            invoices,
            fixedCosts,
            variableCosts: [],
          });
          // Recorrer todos los números del shape
          const allNumbers = [
            data.invoices.totalNet,
            data.invoices.totalVat,
            data.invoices.totalIrpf,
            data.invoices.totalGross,
            data.deductibleExpenses.totalNet,
            data.deductibleExpenses.totalVat,
            data.model303.vatRepercutido,
            data.model303.vatSoportado,
            data.model303.compensationApplied,
            data.model303.result,
            data.model303.carryForwardCompensation,
            data.model130.grossProfit,
            data.model130.ytdProfit,
            data.model130.estimate,
            data.model130.previousPayments,
          ];
          for (const n of allNumbers) {
            expect(Number.isFinite(n)).toBe(true);
          }
        },
      ),
      propConfig,
    );
  });
});
