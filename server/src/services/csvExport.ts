// ============================================================================
// csvExport.ts — Generadores de CSV para asesorías y exportes contables
// ============================================================================
// Funciones puras que reciben datos ya cargados y devuelven una string CSV
// con BOM UTF-8 (necesario para que Excel español abra los acentos bien).
//
// Formato: separador `;` (estándar Excel-ES, no `,`). Decimal con `,`
// (también ES). Texto entre comillas dobles si contiene `;`, `"` o
// salto de línea.
// ============================================================================

const SEPARATOR = ';';
const NEWLINE = '\r\n';

/** BOM UTF-8 que indica a Excel que el archivo es UTF-8. Sin esto los
 *  acentos salen como "Ã­" / "Ã³" / etc. */
export const UTF8_BOM = '﻿';

/** Escapa un campo CSV para el dialecto Excel-ES. */
export function escapeCsvField(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let s = typeof value === 'number' ? formatNumberEs(value) : String(value);
  const needsQuoting =
    s.includes(SEPARATOR) || s.includes('"') || s.includes('\n') || s.includes('\r');
  if (needsQuoting) {
    s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  return s;
}

/** Formato numérico español: coma decimal, sin separador de miles. */
export function formatNumberEs(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return value.toFixed(2).replace('.', ',');
}

/** Une un array de campos en una fila CSV. */
export function buildRow(cells: Array<string | number | null | undefined>): string {
  return cells.map(escapeCsvField).join(SEPARATOR);
}

// ---------------------------------------------------------------------------
// CSV de facturas
// ---------------------------------------------------------------------------

export interface InvoiceForCsv {
  number: string;
  issueDate: Date;
  clientName: string;
  clientTaxId: string | null;
  subtotalNet: number;
  totalVat: number;
  totalIrpf: number;
  totalGross: number;
  status: string;
  taxRegime: string;
}

export function buildInvoicesCsv(invoices: InvoiceForCsv[]): string {
  const headers = [
    'Número',
    'Fecha emisión',
    'Cliente',
    'NIF',
    'Base imponible',
    'IVA',
    'IRPF retenido',
    'Total',
    'Estado',
    'Régimen fiscal',
  ];
  const rows: string[] = [headers.join(SEPARATOR)];
  for (const inv of invoices) {
    rows.push(
      buildRow([
        inv.number,
        formatDateEs(inv.issueDate),
        inv.clientName,
        inv.clientTaxId ?? '',
        inv.subtotalNet,
        inv.totalVat,
        inv.totalIrpf,
        inv.totalGross,
        translateInvoiceStatus(inv.status),
        translateTaxRegime(inv.taxRegime),
      ]),
    );
  }
  return UTF8_BOM + rows.join(NEWLINE) + NEWLINE;
}

// ---------------------------------------------------------------------------
// CSV de clientes
// ---------------------------------------------------------------------------

export interface ClientForCsv {
  name: string;
  taxId: string | null;
  email: string | null;
  phone: string | null;
  taxRegime: string;
  hasSurcharge: boolean;
  createdAt: Date;
}

export function buildClientsCsv(clients: ClientForCsv[]): string {
  const headers = [
    'Nombre',
    'NIF',
    'Email',
    'Teléfono',
    'Régimen fiscal',
    'Recargo equivalencia',
    'Fecha alta',
  ];
  const rows: string[] = [headers.join(SEPARATOR)];
  for (const c of clients) {
    rows.push(
      buildRow([
        c.name,
        c.taxId ?? '',
        c.email ?? '',
        c.phone ?? '',
        translateTaxRegime(c.taxRegime),
        c.hasSurcharge ? 'Sí' : 'No',
        formatDateEs(c.createdAt),
      ]),
    );
  }
  return UTF8_BOM + rows.join(NEWLINE) + NEWLINE;
}

// ---------------------------------------------------------------------------
// CSV de gastos variables (libro de gastos)
// ---------------------------------------------------------------------------

export interface VariableCostForCsv {
  date: Date;
  description: string;
  amount: number;
  quantity: number | null;
  vatRate: number | null;
  priceIncludesVat: boolean;
  isInvestment: boolean;
}

export function buildVariableCostsCsv(costs: VariableCostForCsv[]): string {
  const headers = [
    'Fecha',
    'Concepto',
    'Importe',
    'Cantidad',
    'Tipo IVA (%)',
    'Precio incluye IVA',
    'Tipo gasto',
  ];
  const rows: string[] = [headers.join(SEPARATOR)];
  for (const c of costs) {
    rows.push(
      buildRow([
        formatDateEs(c.date),
        c.description,
        c.amount,
        c.quantity ?? 1,
        c.vatRate ?? 21,
        c.priceIncludesVat ? 'Sí' : 'No',
        c.isInvestment ? 'Inversión' : 'Gasto corriente',
      ]),
    );
  }
  return UTF8_BOM + rows.join(NEWLINE) + NEWLINE;
}

// ---------------------------------------------------------------------------
// Helpers de formato es-ES
// ---------------------------------------------------------------------------

export function formatDateEs(d: Date): string {
  const day = String(d.getUTCDate()).padStart(2, '0');
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const year = d.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

const STATUS_TRANSLATIONS: Record<string, string> = {
  DRAFT: 'Borrador',
  ISSUED: 'Emitida',
  PAID: 'Cobrada',
  VOIDED: 'Anulada',
  RECTIFIED: 'Rectificada',
  RECTIFYING: 'Rectificativa',
};

export function translateInvoiceStatus(s: string): string {
  return STATUS_TRANSLATIONS[s] ?? s;
}

const REGIME_TRANSLATIONS: Record<string, string> = {
  NATIONAL: 'Nacional',
  EU_INTRA: 'Intracomunitario',
  NON_EU: 'Tercer país',
};

export function translateTaxRegime(r: string): string {
  return REGIME_TRANSLATIONS[r] ?? r;
}
