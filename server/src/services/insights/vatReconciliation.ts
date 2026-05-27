// ============================================================================
// vatReconciliation.ts — Conciliación libro IVA ↔ Modelo 303 presentado
// ============================================================================
// El usuario presenta su 303 trimestral con cifras totales. Más tarde el
// libro IVA acumula los asientos detallados. Si presentó MAL el 303 (por
// error humano o porque hubo asientos pendientes) o si el libro tiene
// asientos que no entraron en el 303, este servicio lo detecta línea a línea.
//
// Casilla 303 → operación origen:
//   01-03  Base imponible repercutida 21% / cuota
//   04-06  Base imponible repercutida 10% / cuota
//   07-09  Base imponible repercutida  4% / cuota
//   28-29  Base imponible adquisiciones interiores corrientes
//   30-31  Cuota soportada
//   ... (simplificado)
// ============================================================================

export interface ReconciliationLibroEntry {
  /** Fecha del asiento YYYY-MM-DD. */
  date: string;
  /** REPERCUTIDO o SOPORTADO. */
  kind: 'REPERCUTIDO' | 'SOPORTADO';
  /** Tipo IVA aplicado (0, 4, 10, 21). */
  vatRate: number;
  /** Base imponible. */
  base: number;
  /** Cuota IVA. */
  vatAmount: number;
}

export interface Reported303 {
  /** Trimestre Q1-Q4. */
  quarter: 1 | 2 | 3 | 4;
  /** Año. */
  year: number;
  /** Base + cuota IVA repercutido por tipo. */
  vatCharged: {
    rate21: { base: number; quota: number };
    rate10: { base: number; quota: number };
    rate4: { base: number; quota: number };
  };
  /** Base + cuota IVA soportado total (sin desglose tipo). */
  vatPaid: { base: number; quota: number };
}

export interface ReconciliationIssue {
  /** Casilla afectada o concepto. */
  reference: string;
  severity: 'error' | 'warning';
  message: string;
  /** Importe declarado en 303. */
  reported: number;
  /** Importe según libro. */
  fromBook: number;
  /** Diferencia. */
  delta: number;
}

export interface ReconciliationResult {
  ok: boolean;
  issues: ReconciliationIssue[];
  /** Sumas calculadas desde el libro. */
  summary: {
    bookCharged21: { base: number; quota: number };
    bookCharged10: { base: number; quota: number };
    bookCharged4: { base: number; quota: number };
    bookPaid: { base: number; quota: number };
  };
  /** Mensaje resumen. */
  humanMessage: string;
}

// ---- helpers --------------------------------------------------------------

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function quarterRange(year: number, q: 1 | 2 | 3 | 4): { from: string; to: string } {
  const startMonth = (q - 1) * 3;
  const start = new Date(Date.UTC(year, startMonth, 1));
  const end = new Date(Date.UTC(year, startMonth + 3, 0));
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
}

const TOL = 0.5;

function diffIssue(
  reference: string,
  reported: number,
  fromBook: number,
  what: string,
): ReconciliationIssue | null {
  const delta = round2(reported - fromBook);
  if (Math.abs(delta) <= TOL) return null;
  return {
    reference,
    severity: 'error',
    message: `${what}: declarado ${reported.toFixed(2)}€ vs libro ${fromBook.toFixed(2)}€ (diferencia ${delta.toFixed(2)}€).`,
    reported: round2(reported),
    fromBook: round2(fromBook),
    delta,
  };
}

// ---- API ------------------------------------------------------------------

export function reconcileVat(
  libroEntries: ReconciliationLibroEntry[],
  reported: Reported303,
): ReconciliationResult {
  const range = quarterRange(reported.year, reported.quarter);
  const filtered = libroEntries.filter((e) => e.date >= range.from && e.date <= range.to);

  const sumBy = (kind: 'REPERCUTIDO' | 'SOPORTADO', rate?: number) => {
    const subset = filtered.filter(
      (e) => e.kind === kind && (rate === undefined || e.vatRate === rate),
    );
    return {
      base: round2(subset.reduce((a, e) => a + e.base, 0)),
      quota: round2(subset.reduce((a, e) => a + e.vatAmount, 0)),
    };
  };

  const summary = {
    bookCharged21: sumBy('REPERCUTIDO', 21),
    bookCharged10: sumBy('REPERCUTIDO', 10),
    bookCharged4: sumBy('REPERCUTIDO', 4),
    bookPaid: sumBy('SOPORTADO'),
  };

  const issues: ReconciliationIssue[] = [];

  function tryAdd(issue: ReconciliationIssue | null) {
    if (issue) issues.push(issue);
  }

  tryAdd(
    diffIssue(
      '303.01',
      reported.vatCharged.rate21.base,
      summary.bookCharged21.base,
      'Base IVA 21%',
    ),
  );
  tryAdd(
    diffIssue(
      '303.03',
      reported.vatCharged.rate21.quota,
      summary.bookCharged21.quota,
      'Cuota IVA 21%',
    ),
  );
  tryAdd(
    diffIssue(
      '303.04',
      reported.vatCharged.rate10.base,
      summary.bookCharged10.base,
      'Base IVA 10%',
    ),
  );
  tryAdd(
    diffIssue(
      '303.06',
      reported.vatCharged.rate10.quota,
      summary.bookCharged10.quota,
      'Cuota IVA 10%',
    ),
  );
  tryAdd(
    diffIssue('303.07', reported.vatCharged.rate4.base, summary.bookCharged4.base, 'Base IVA 4%'),
  );
  tryAdd(
    diffIssue(
      '303.09',
      reported.vatCharged.rate4.quota,
      summary.bookCharged4.quota,
      'Cuota IVA 4%',
    ),
  );
  tryAdd(diffIssue('303.28', reported.vatPaid.base, summary.bookPaid.base, 'Base IVA soportado'));
  tryAdd(
    diffIssue('303.29', reported.vatPaid.quota, summary.bookPaid.quota, 'Cuota IVA soportado'),
  );

  let humanMessage: string;
  if (issues.length === 0) {
    humanMessage = `✓ Conciliación correcta: el Modelo 303 Q${reported.quarter} ${reported.year} coincide con el libro de IVA.`;
  } else {
    const totalDelta = issues.reduce((a, i) => a + Math.abs(i.delta), 0);
    humanMessage = `⚠️ ${issues.length} discrepancia(s) en el 303 Q${reported.quarter}. Diferencia total: ${round2(totalDelta)}€. Considera presentar una rectificativa.`;
  }

  return {
    ok: issues.length === 0,
    issues,
    summary,
    humanMessage,
  };
}
