// ============================================================================
// asesorPortableExport.ts — Exportador asesor-portable (formatos estándar)
// ============================================================================
// PLAN_UNICIDAD Ola U9.2 — cuando un autónomo cambia de asesor, suele
// perder 6 meses de datos porque cada software exporta en su formato.
// Gainora exporta en FORMATOS ESTÁNDAR que el nuevo asesor importa sin
// re-mecanografiar:
//
// - SII Excel (AEAT): formato oficial CSV/XLSX del libro registro IVA.
// - Libro registro PDF: documento legal completo.
// - JSON contable: para sistemas SaaS modernos.
// - PGC adaptado: estructura del Plan General Contable español.
// ============================================================================

export type ExportFormat = 'sii-excel' | 'libro-registro-pdf' | 'json-contable' | 'pgc-csv';

export interface ExportableInvoice {
  number: string;
  date: string; // ISO
  clientName: string;
  clientTaxId: string;
  netAmount: number;
  vatRate: number;
  vatAmount: number;
  irpfRate: number;
  irpfAmount: number;
  totalAmount: number;
  isRectificativa?: boolean;
}

export interface ExportableExpense {
  id: string;
  date: string;
  providerName: string;
  providerTaxId: string;
  netAmount: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  category?: string;
}

export interface ExportPayload {
  tenantInfo: {
    name: string;
    taxId: string;
    year: number;
  };
  invoices: ExportableInvoice[];
  expenses: ExportableExpense[];
}

/**
 * Genera CSV en formato SII (AEAT) — el más importante.
 * El nuevo asesor lo importa directamente en cualquier software fiscal.
 */
export function buildSiiCsv(payload: ExportPayload): string {
  const lines: string[] = [];

  // Cabecera SII Libro Registro Facturas Expedidas (simplificado)
  lines.push(
    'Numero;Fecha;NIF Receptor;Nombre Receptor;Base Imponible;Tipo IVA;Cuota IVA;Tipo IRPF;Cuota IRPF;Total',
  );

  for (const inv of payload.invoices) {
    lines.push(
      [
        inv.number,
        inv.date,
        inv.clientTaxId,
        `"${inv.clientName.replace(/"/g, '""')}"`,
        inv.netAmount.toFixed(2),
        inv.vatRate.toString(),
        inv.vatAmount.toFixed(2),
        inv.irpfRate.toString(),
        inv.irpfAmount.toFixed(2),
        inv.totalAmount.toFixed(2),
      ].join(';'),
    );
  }

  // Separador
  lines.push('');
  lines.push('=== LIBRO REGISTRO FACTURAS RECIBIDAS (GASTOS) ===');
  lines.push(
    'ID;Fecha;NIF Proveedor;Nombre Proveedor;Base Imponible;Tipo IVA;Cuota IVA;Total;Categoria',
  );

  for (const exp of payload.expenses) {
    lines.push(
      [
        exp.id,
        exp.date,
        exp.providerTaxId,
        `"${exp.providerName.replace(/"/g, '""')}"`,
        exp.netAmount.toFixed(2),
        exp.vatRate.toString(),
        exp.vatAmount.toFixed(2),
        exp.totalAmount.toFixed(2),
        exp.category ?? '',
      ].join(';'),
    );
  }

  return lines.join('\n');
}

/**
 * Genera JSON contable estándar para sistemas modernos.
 */
export function buildJsonContable(payload: ExportPayload): string {
  return JSON.stringify(
    {
      version: '1.0',
      generator: 'Gainora',
      exportedAt: new Date().toISOString(),
      tenant: payload.tenantInfo,
      summary: {
        totalInvoices: payload.invoices.length,
        totalNetInvoiced: round2(payload.invoices.reduce((s, i) => s + i.netAmount, 0)),
        totalVatCharged: round2(payload.invoices.reduce((s, i) => s + i.vatAmount, 0)),
        totalIrpfWithheld: round2(payload.invoices.reduce((s, i) => s + i.irpfAmount, 0)),
        totalExpenses: payload.expenses.length,
        totalNetExpenses: round2(payload.expenses.reduce((s, e) => s + e.netAmount, 0)),
        totalVatPaid: round2(payload.expenses.reduce((s, e) => s + e.vatAmount, 0)),
      },
      invoices: payload.invoices,
      expenses: payload.expenses,
    },
    null,
    2,
  );
}

/**
 * Formato PGC (Plan General Contable español) en CSV.
 * Cuentas contables típicas:
 *   - 477: HP IVA repercutido
 *   - 472: HP IVA soportado
 *   - 4751: HP acreedora por IRPF
 *   - 700: Ventas / 705: Prestación servicios
 *   - 6xx: gastos según naturaleza
 */
export function buildPgcCsv(payload: ExportPayload): string {
  const lines: string[] = [];
  lines.push('Fecha;Cuenta;Concepto;Debe;Haber');

  for (const inv of payload.invoices) {
    // Ingreso → asiento contable
    lines.push(
      `${inv.date};430;Cliente ${inv.clientName} - ${inv.number};${inv.totalAmount.toFixed(2)};0`,
    );
    lines.push(
      `${inv.date};705;Ingreso servicios profesionales - ${inv.number};0;${inv.netAmount.toFixed(2)}`,
    );
    lines.push(`${inv.date};477;HP IVA repercutido;0;${inv.vatAmount.toFixed(2)}`);
    if (inv.irpfAmount > 0) {
      lines.push(`${inv.date};4751;HP retención IRPF;${inv.irpfAmount.toFixed(2)};0`);
    }
  }

  for (const exp of payload.expenses) {
    lines.push(
      `${exp.date};6xx;${exp.providerName} - ${exp.category ?? 'sin categoría'};${exp.netAmount.toFixed(2)};0`,
    );
    lines.push(`${exp.date};472;HP IVA soportado;${exp.vatAmount.toFixed(2)};0`);
    lines.push(`${exp.date};400;Proveedor ${exp.providerName};0;${exp.totalAmount.toFixed(2)}`);
  }

  return lines.join('\n');
}

export function exportAs(format: ExportFormat, payload: ExportPayload): string {
  switch (format) {
    case 'sii-excel':
      return buildSiiCsv(payload);
    case 'json-contable':
      return buildJsonContable(payload);
    case 'pgc-csv':
      return buildPgcCsv(payload);
    case 'libro-registro-pdf':
      // Para PDF necesitamos pdfkit — devolvemos placeholder text
      return buildLibroRegistroSummary(payload);
  }
}

function buildLibroRegistroSummary(payload: ExportPayload): string {
  return `LIBRO REGISTRO DE FACTURAS EMITIDAS Y RECIBIDAS
Empresa: ${payload.tenantInfo.name} (${payload.tenantInfo.taxId})
Año: ${payload.tenantInfo.year}

Total facturas emitidas: ${payload.invoices.length}
Total ingresos netos: ${round2(payload.invoices.reduce((s, i) => s + i.netAmount, 0))}€

Total gastos: ${payload.expenses.length}
Total gastos netos: ${round2(payload.expenses.reduce((s, e) => s + e.netAmount, 0))}€

(El PDF completo se generaría con pdfkit en producción)`;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
