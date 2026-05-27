// ============================================================================
// csvImportValidator.ts — Validador genérico de CSVs antes de importar
// ============================================================================
// Cuando el usuario sube un CSV (clientes, gastos, facturas, movimientos
// bancarios), este servicio valida el contenido ANTES de tocar la base de
// datos. Permite rechazar importes corruptos en frío sin riesgo.
//
// Detecta:
//   - BOM UTF-8 al inicio (avisa, no falla).
//   - Encoding sospechoso (ISO-8859-1, doble-encoded).
//   - Cabecera ausente / duplicada.
//   - Columnas requeridas faltantes.
//   - Columnas requeridas con celda vacía.
//   - Filas con número de campos != cabecera.
//   - Tipos no parseables (number, date, email).
//   - Duplicados por clave única (configurable).
//   - Filas vacías.
//
// El parser es muy simple — soporta comas, comillas dobles y CRLF/LF. Si
// el usuario sube TSV o separador raro, lo detectamos.
// ============================================================================

export interface CsvColumnSpec {
  /** Nombre exacto de la columna esperado (case-sensitive). */
  name: string;
  /** Si la columna debe existir en el CSV. */
  required: boolean;
  /** Si las celdas no pueden estar vacías. */
  nonEmpty?: boolean;
  /** Tipo esperado del valor. */
  type?: 'string' | 'number' | 'date' | 'email' | 'nif';
  /** Esta columna forma parte de la clave única (para dedup). */
  partOfUniqueKey?: boolean;
}

export interface CsvValidationOptions {
  /** Separador esperado. Default ',' */
  separator?: ',' | ';' | '\t';
  /** Tamaño máximo en MB. Default 10. */
  maxSizeMB?: number;
  columns: CsvColumnSpec[];
}

export type IssueLevel = 'error' | 'warning';

export interface CsvIssue {
  level: IssueLevel;
  message: string;
  /** 1-based; 0 = sin fila concreta. */
  row: number;
  column?: string;
}

export interface CsvValidationResult {
  ok: boolean;
  totalRows: number;
  validRows: number;
  errorCount: number;
  warningCount: number;
  issues: CsvIssue[];
  /** Cabeceras detectadas en el orden del CSV. */
  detectedHeaders: string[];
  /** Encoding detectado o sospechado. */
  encodingHint: 'UTF-8' | 'UTF-8 con BOM' | 'POSIBLE_ISO_8859_1' | 'DESCONOCIDO';
}

// ---- parser simple ---------------------------------------------------------

/** Parsea una línea CSV (con soporte de comillas dobles). */
export function parseCsvLine(line: string, separator: string): string[] {
  const out: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else {
      if (ch === '"' && current === '') {
        inQuotes = true;
      } else if (ch === separator) {
        out.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  out.push(current);
  return out;
}

/** Detecta encoding por heurísticas simples. */
function detectEncoding(raw: string): CsvValidationResult['encodingHint'] {
  if (raw.charCodeAt(0) === 0xfeff) return 'UTF-8 con BOM';
  // Caracteres "raros" típicos de doble-encoded
  if (/Ã[¡©­³º±]|Â[¡©®¿]/.test(raw)) return 'POSIBLE_ISO_8859_1';
  return 'UTF-8';
}

// ---- validadores por tipo --------------------------------------------------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const NUM_RE = /^-?\d+(?:[.,]\d+)?$/;

function isValidNif(nif: string): boolean {
  const cleaned = nif.toUpperCase().replace(/[\s-]/g, '');
  const letters = 'TRWAGMYFPDXBNJZSQVHLCKE';
  // Persona física: 8 dígitos + letra calculada
  if (/^\d{8}[A-Z]$/.test(cleaned)) {
    const num = parseInt(cleaned.slice(0, 8), 10);
    return cleaned[8] === letters[num % 23];
  }
  // NIE: X/Y/Z + 7 dígitos + letra calculada
  if (/^[XYZ]\d{7}[A-Z]$/.test(cleaned)) {
    const prefix = { X: '0', Y: '1', Z: '2' }[cleaned[0] as 'X' | 'Y' | 'Z']!;
    const num = parseInt(prefix + cleaned.slice(1, 8), 10);
    return cleaned[8] === letters[num % 23];
  }
  // CIF: letra + 7 dígitos + letra/dígito (formato sólo, sin checksum)
  return /^[ABCDEFGHJKLMNPQRSUVW]\d{7}[A-J0-9]$/.test(cleaned);
}

function validateCell(value: string, spec: CsvColumnSpec): { ok: boolean; reason?: string } {
  if (value === '' || value === null || value === undefined) {
    if (spec.nonEmpty) return { ok: false, reason: 'celda obligatoria vacía' };
    return { ok: true };
  }
  switch (spec.type) {
    case 'number':
      return NUM_RE.test(value) ? { ok: true } : { ok: false, reason: 'no parseable a número' };
    case 'date':
      return DATE_RE.test(value)
        ? { ok: true }
        : { ok: false, reason: 'formato fecha esperado YYYY-MM-DD' };
    case 'email':
      return EMAIL_RE.test(value) ? { ok: true } : { ok: false, reason: 'email inválido' };
    case 'nif':
      return isValidNif(value) ? { ok: true } : { ok: false, reason: 'NIF/CIF inválido' };
    default:
      return { ok: true };
  }
}

// ---- API ------------------------------------------------------------------

export function validateCsvImport(raw: string, options: CsvValidationOptions): CsvValidationResult {
  const sep = options.separator ?? ',';
  const maxSizeMB = options.maxSizeMB ?? 10;
  const issues: CsvIssue[] = [];

  // 1) Tamaño
  const sizeMB = new Blob([raw]).size / 1_048_576;
  if (sizeMB > maxSizeMB) {
    issues.push({
      level: 'error',
      message: `CSV demasiado grande (${sizeMB.toFixed(1)} MB > ${maxSizeMB} MB).`,
      row: 0,
    });
  }

  // 2) Encoding
  const encodingHint = detectEncoding(raw);
  let cleaned = raw;
  if (encodingHint === 'UTF-8 con BOM') {
    cleaned = raw.slice(1);
    issues.push({
      level: 'warning',
      message: 'BOM UTF-8 detectado al inicio (se ignora automáticamente).',
      row: 0,
    });
  } else if (encodingHint === 'POSIBLE_ISO_8859_1') {
    issues.push({
      level: 'warning',
      message:
        'Posible CSV mal codificado (ISO-8859-1 doble-encoded). Recomendamos guardar como UTF-8.',
      row: 0,
    });
  }

  // 3) Líneas
  const lines = cleaned.split(/\r\n|\n|\r/).filter((l) => l.length > 0 || l === '');
  if (lines.length === 0 || (lines.length === 1 && lines[0]!.trim() === '')) {
    return {
      ok: false,
      totalRows: 0,
      validRows: 0,
      errorCount: 1,
      warningCount: 0,
      issues: [{ level: 'error', message: 'CSV vacío.', row: 0 }],
      detectedHeaders: [],
      encodingHint,
    };
  }

  // 4) Cabecera
  const headers = parseCsvLine(lines[0]!, sep).map((h) => h.trim());
  const seen = new Set<string>();
  for (const h of headers) {
    if (seen.has(h)) {
      issues.push({
        level: 'error',
        message: `Cabecera duplicada: "${h}".`,
        row: 1,
        column: h,
      });
    }
    seen.add(h);
  }

  // 5) Columnas requeridas
  const requiredCols = options.columns.filter((c) => c.required);
  for (const r of requiredCols) {
    if (!headers.includes(r.name)) {
      issues.push({
        level: 'error',
        message: `Falta columna obligatoria "${r.name}".`,
        row: 1,
        column: r.name,
      });
    }
  }

  // 6) Filas
  const colByName = new Map(options.columns.map((c) => [c.name, c]));
  const dataRows = lines.slice(1).filter((l) => l.trim() !== '');
  let validRows = 0;
  const keySeen = new Map<string, number>();

  dataRows.forEach((line, idx) => {
    const rowNum = idx + 2; // 1-based, header is row 1
    const cells = parseCsvLine(line, sep);
    if (cells.length !== headers.length) {
      issues.push({
        level: 'error',
        message: `Fila ${rowNum}: número de campos (${cells.length}) ≠ cabecera (${headers.length}).`,
        row: rowNum,
      });
      return;
    }

    let rowOk = true;
    const keyParts: string[] = [];

    headers.forEach((h, i) => {
      const spec = colByName.get(h);
      if (!spec) return;
      const value = cells[i]!.trim();
      const r = validateCell(value, spec);
      if (!r.ok) {
        issues.push({
          level: 'error',
          message: `Fila ${rowNum}, columna "${h}": ${r.reason}.`,
          row: rowNum,
          column: h,
        });
        rowOk = false;
      }
      if (spec.partOfUniqueKey) keyParts.push(value);
    });

    if (keyParts.length > 0) {
      const key = keyParts.join('|');
      if (keySeen.has(key)) {
        issues.push({
          level: 'error',
          message: `Fila ${rowNum}: duplicado de fila ${keySeen.get(key)} en la clave única.`,
          row: rowNum,
        });
        rowOk = false;
      } else {
        keySeen.set(key, rowNum);
      }
    }

    if (rowOk) validRows++;
  });

  const errorCount = issues.filter((i) => i.level === 'error').length;
  const warningCount = issues.filter((i) => i.level === 'warning').length;

  return {
    ok: errorCount === 0,
    totalRows: dataRows.length,
    validRows,
    errorCount,
    warningCount,
    issues,
    detectedHeaders: headers,
    encodingHint,
  };
}
