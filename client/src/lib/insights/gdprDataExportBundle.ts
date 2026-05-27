// ============================================================================
// gdprDataExportBundle.ts — Exportador RGPD art. 20 (derecho a portabilidad)
// ============================================================================
// El usuario tiene derecho a recibir TODOS sus datos personales en formato
// estructurado, comúnmente usado y de lectura mecánica (RGPD art. 20).
//
// Este servicio construye un MANIFEST + N archivos (JSON/CSV) que el
// controller wrapará en un ZIP. La función es pura — recibe los datos en
// memoria, devuelve `{filename: content}`. La generación del ZIP se hace
// fuera (la dejamos al controller con archiver o jszip).
//
// 8 archivos generados:
//   - manifest.json          metadatos del export
//   - account.json           perfil + ajustes
//   - invoices.csv           facturas emitidas
//   - invoices_received.csv  gastos
//   - clients.csv            clientes
//   - bank_movements.csv     movimientos bancarios importados
//   - audit_log.csv          log de actividad del usuario
//   - tax_filings.csv        modelos presentados (303/130/etc)
// ============================================================================

export interface AccountData {
  userId: string;
  email: string;
  fullName: string;
  nif: string;
  address?: string;
  createdAt: string;
  settings: Record<string, unknown>;
}

export interface InvoiceData {
  id: string;
  invoiceNumber: string;
  issueDate: string;
  customerNif: string;
  customerName: string;
  base: number;
  vat: number;
  total: number;
  status: string;
}

export interface ClientData {
  id: string;
  name: string;
  nif: string;
  email?: string;
  createdAt: string;
}

export interface BankMovementData {
  id: string;
  date: string;
  description: string;
  amount: number;
  category?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  entity: string;
  entityId?: string;
  ip?: string;
}

export interface TaxFilingData {
  id: string;
  model: string;
  fiscalYear: number;
  quarter?: number;
  submittedAt: string;
  status: string;
}

export interface ExportBundleInput {
  account: AccountData;
  invoicesIssued: InvoiceData[];
  invoicesReceived: InvoiceData[];
  clients: ClientData[];
  bankMovements: BankMovementData[];
  auditLog: AuditLogEntry[];
  taxFilings: TaxFilingData[];
  /** Fecha de generación (test-friendly). Default = now. */
  generatedAt?: Date;
}

export interface ExportFile {
  filename: string;
  /** UTF-8 string. */
  content: string;
  /** Tipo MIME para HTTP headers cuando se sirva individual. */
  mimeType: 'application/json' | 'text/csv';
}

export interface ExportBundleResult {
  files: ExportFile[];
  manifest: {
    generatedAt: string;
    userId: string;
    counts: Record<string, number>;
    rgpdArticle: 'Art. 20 GDPR/RGPD — Right to data portability';
    format: 'JSON + CSV';
  };
}

// ---- helpers CSV ----------------------------------------------------------

/** Escapa un valor para CSV (RFC 4180): comillas, coma, salto de línea. */
export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return '';
  const s = String(value);
  if (/["\r\n,]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/** Convierte filas a CSV con cabecera. */
export function toCsv<T>(rows: T[], columns: Array<{ key: keyof T; header: string }>): string {
  const header = columns.map((c) => csvEscape(c.header)).join(',');
  const lines = rows.map((row) =>
    columns.map((c) => csvEscape((row as Record<string, unknown>)[c.key as string])).join(','),
  );
  return [header, ...lines].join('\r\n') + '\r\n';
}

// ---- API ------------------------------------------------------------------

export function buildExportBundle(input: ExportBundleInput): ExportBundleResult {
  const generatedAt = (input.generatedAt ?? new Date()).toISOString();
  const counts = {
    invoicesIssued: input.invoicesIssued.length,
    invoicesReceived: input.invoicesReceived.length,
    clients: input.clients.length,
    bankMovements: input.bankMovements.length,
    auditLog: input.auditLog.length,
    taxFilings: input.taxFilings.length,
  };

  const manifest = {
    generatedAt,
    userId: input.account.userId,
    counts,
    rgpdArticle: 'Art. 20 GDPR/RGPD — Right to data portability' as const,
    format: 'JSON + CSV' as const,
  };

  const files: ExportFile[] = [];

  // 1) manifest.json
  files.push({
    filename: 'manifest.json',
    content: JSON.stringify(manifest, null, 2) + '\n',
    mimeType: 'application/json',
  });

  // 2) account.json
  files.push({
    filename: 'account.json',
    content: JSON.stringify(input.account, null, 2) + '\n',
    mimeType: 'application/json',
  });

  // 3) invoices.csv (emitidas)
  files.push({
    filename: 'invoices.csv',
    content: toCsv(input.invoicesIssued, [
      { key: 'id', header: 'id' },
      { key: 'invoiceNumber', header: 'invoice_number' },
      { key: 'issueDate', header: 'issue_date' },
      { key: 'customerNif', header: 'customer_nif' },
      { key: 'customerName', header: 'customer_name' },
      { key: 'base', header: 'base_eur' },
      { key: 'vat', header: 'vat_eur' },
      { key: 'total', header: 'total_eur' },
      { key: 'status', header: 'status' },
    ]),
    mimeType: 'text/csv',
  });

  // 4) invoices_received.csv (recibidas/gastos)
  files.push({
    filename: 'invoices_received.csv',
    content: toCsv(input.invoicesReceived, [
      { key: 'id', header: 'id' },
      { key: 'invoiceNumber', header: 'invoice_number' },
      { key: 'issueDate', header: 'issue_date' },
      { key: 'customerNif', header: 'supplier_nif' },
      { key: 'customerName', header: 'supplier_name' },
      { key: 'base', header: 'base_eur' },
      { key: 'vat', header: 'vat_eur' },
      { key: 'total', header: 'total_eur' },
      { key: 'status', header: 'status' },
    ]),
    mimeType: 'text/csv',
  });

  // 5) clients.csv
  files.push({
    filename: 'clients.csv',
    content: toCsv(input.clients, [
      { key: 'id', header: 'id' },
      { key: 'name', header: 'name' },
      { key: 'nif', header: 'nif' },
      { key: 'email', header: 'email' },
      { key: 'createdAt', header: 'created_at' },
    ]),
    mimeType: 'text/csv',
  });

  // 6) bank_movements.csv
  files.push({
    filename: 'bank_movements.csv',
    content: toCsv(input.bankMovements, [
      { key: 'id', header: 'id' },
      { key: 'date', header: 'date' },
      { key: 'description', header: 'description' },
      { key: 'amount', header: 'amount_eur' },
      { key: 'category', header: 'category' },
    ]),
    mimeType: 'text/csv',
  });

  // 7) audit_log.csv
  files.push({
    filename: 'audit_log.csv',
    content: toCsv(input.auditLog, [
      { key: 'id', header: 'id' },
      { key: 'timestamp', header: 'timestamp' },
      { key: 'action', header: 'action' },
      { key: 'entity', header: 'entity' },
      { key: 'entityId', header: 'entity_id' },
      { key: 'ip', header: 'ip' },
    ]),
    mimeType: 'text/csv',
  });

  // 8) tax_filings.csv
  files.push({
    filename: 'tax_filings.csv',
    content: toCsv(input.taxFilings, [
      { key: 'id', header: 'id' },
      { key: 'model', header: 'model' },
      { key: 'fiscalYear', header: 'fiscal_year' },
      { key: 'quarter', header: 'quarter' },
      { key: 'submittedAt', header: 'submitted_at' },
      { key: 'status', header: 'status' },
    ]),
    mimeType: 'text/csv',
  });

  return { files, manifest };
}
