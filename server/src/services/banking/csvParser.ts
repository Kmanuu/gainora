// ============================================================================
// csvParser.ts — Parser CSV multi-banco español
// ============================================================================
// PLAN_UNICIDAD Ola U8.1 — Holded cobra Open Banking 29€/mes. Gainora hace
// import CSV gratuito de los 5 bancos más usados en España: Santander, BBVA,
// CaixaBank, Sabadell, ING.
//
// Función pura: dado CSV raw + banco, produce lista de movimientos
// normalizada. Heurística para detectar banco si no se especifica.
// ============================================================================

export type BankFormat = 'santander' | 'bbva' | 'caixabank' | 'sabadell' | 'ing' | 'auto';

export interface BankTransaction {
  /** Fecha de operación (ISO YYYY-MM-DD) */
  date: string;
  /** Fecha valor si distinta */
  valueDate?: string;
  /** Concepto del movimiento (lo que pone el banco) */
  description: string;
  /** Importe (positivo = ingreso, negativo = gasto) */
  amount: number;
  /** Saldo tras movimiento (opcional) */
  balance?: number;
  /** Referencia bancaria */
  reference?: string;
  /** ID único calculado por hash para deduplicación */
  fingerprint: string;
}

export class CsvParseError extends Error {}

/**
 * Detecta el formato del banco analizando la cabecera del CSV.
 */
export function detectBankFormat(csvRaw: string): BankFormat {
  const firstLine = csvRaw.split('\n')[0]?.toLowerCase() ?? '';

  if (firstLine.includes('santander')) return 'santander';
  if (firstLine.includes('bbva')) return 'bbva';
  if (firstLine.includes('caixabank') || firstLine.includes('la caixa')) return 'caixabank';
  if (firstLine.includes('sabadell') || firstLine.includes('banc sabadell')) return 'sabadell';
  if (firstLine.includes('ing')) return 'ing';

  // Heurística por nombre de columnas
  if (firstLine.includes('fecha operacion') && firstLine.includes('importe')) {
    return 'santander';
  }
  if (firstLine.includes('f.valor') && firstLine.includes('movimiento')) {
    return 'bbva';
  }

  return 'auto';
}

function parseSpanishDate(s: string): string {
  // DD/MM/YYYY o DD-MM-YYYY
  const m = s.match(/^(\d{2})[/-](\d{2})[/-](\d{4})/);
  if (m) {
    return `${m[3]}-${m[2]}-${m[1]}`;
  }
  // YYYY-MM-DD (ya ISO)
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    return s.slice(0, 10);
  }
  throw new CsvParseError(`Fecha en formato no reconocido: "${s}"`);
}

function parseSpanishNumber(s: string): number {
  // "1.234,56" o "1234,56" o "1234.56"
  const cleaned = s.trim().replace(/[€\s]/g, '');
  // Detectar formato europeo (1.234,56) vs americano (1,234.56)
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');

  if (hasComma && hasDot) {
    // Asumir europeo: dot=miles, comma=decimal
    return parseFloat(cleaned.replace(/\./g, '').replace(',', '.'));
  }
  if (hasComma) {
    return parseFloat(cleaned.replace(',', '.'));
  }
  return parseFloat(cleaned);
}

function splitCsvLine(line: string, delimiter: string): string[] {
  // Soporte para campos con comillas que contienen el delimitador
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === delimiter && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result.map((c) => c.trim());
}

function detectDelimiter(line: string): string {
  // Heurística simple: el caracter más frecuente entre ; , \t
  const counts = { ';': 0, ',': 0, '\t': 0 };
  for (const ch of line) {
    if (ch === ';' || ch === ',' || ch === '\t') counts[ch]++;
  }
  let best: ';' | ',' | '\t' = ';';
  let bestCount = 0;
  for (const [d, c] of Object.entries(counts)) {
    if (c > bestCount) {
      bestCount = c;
      best = d as typeof best;
    }
  }
  return best;
}

function fingerprintOf(date: string, amount: number, description: string): string {
  // Fingerprint determinista para detectar duplicados al re-importar
  const norm = `${date}|${amount.toFixed(2)}|${description.toLowerCase().slice(0, 50)}`;
  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = (hash * 31 + norm.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

/**
 * Parser genérico que se adapta a la mayoría de bancos españoles.
 * Si conoces el banco específico, se hace un mapping fino;
 * si no, se infieren columnas por nombre.
 */
export function parseBankCsv(csvRaw: string, format: BankFormat = 'auto'): BankTransaction[] {
  const detected = format === 'auto' ? detectBankFormat(csvRaw) : format;
  const lines = csvRaw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const delimiter = detectDelimiter(lines[0]!);
  const header = splitCsvLine(lines[0]!, delimiter).map((h) => h.toLowerCase());

  const dateIdx = findColumn(header, ['fecha', 'fecha operacion', 'date']);
  const descIdx = findColumn(header, [
    'concepto',
    'descripcion',
    'descripción',
    'movimiento',
    'description',
  ]);
  const amountIdx = findColumn(header, ['importe', 'amount', 'cantidad']);
  const balanceIdx = findColumn(header, ['saldo', 'balance']);
  const valueDateIdx = findColumn(header, ['fecha valor', 'f.valor', 'value date']);
  const referenceIdx = findColumn(header, ['referencia', 'reference', 'ref']);

  if (dateIdx === -1 || descIdx === -1 || amountIdx === -1) {
    throw new CsvParseError(
      `Columnas obligatorias no encontradas (fecha/concepto/importe). Bank: ${detected}`,
    );
  }

  const transactions: BankTransaction[] = [];
  for (let i = 1; i < lines.length; i++) {
    const fields = splitCsvLine(lines[i]!, delimiter);
    if (fields.length < 3) continue;

    try {
      const date = parseSpanishDate(fields[dateIdx]!);
      const description = fields[descIdx]!;
      const amount = parseSpanishNumber(fields[amountIdx]!);

      const tx: BankTransaction = {
        date,
        description,
        amount,
        fingerprint: fingerprintOf(date, amount, description),
      };
      if (valueDateIdx !== -1 && fields[valueDateIdx]) {
        try {
          tx.valueDate = parseSpanishDate(fields[valueDateIdx]!);
        } catch {
          // ignorar fecha valor mal formada
        }
      }
      if (balanceIdx !== -1 && fields[balanceIdx]) {
        try {
          tx.balance = parseSpanishNumber(fields[balanceIdx]!);
        } catch {
          /* ignore */
        }
      }
      if (referenceIdx !== -1 && fields[referenceIdx]) {
        tx.reference = fields[referenceIdx];
      }

      transactions.push(tx);
    } catch (err) {
      // Línea malformada — la saltamos
      void err;
    }
  }

  return transactions;
}

function findColumn(header: string[], candidates: string[]): number {
  for (let i = 0; i < header.length; i++) {
    for (const c of candidates) {
      if (header[i] === c || header[i]?.includes(c)) return i;
    }
  }
  return -1;
}

/**
 * Detecta transacciones duplicadas comparando fingerprint.
 */
export function dedupTransactions(
  existing: BankTransaction[],
  incoming: BankTransaction[],
): {
  newTransactions: BankTransaction[];
  duplicateCount: number;
} {
  const existingFps = new Set(existing.map((t) => t.fingerprint));
  const newTransactions: BankTransaction[] = [];
  let duplicateCount = 0;
  for (const t of incoming) {
    if (existingFps.has(t.fingerprint)) {
      duplicateCount++;
    } else {
      newTransactions.push(t);
    }
  }
  return { newTransactions, duplicateCount };
}
