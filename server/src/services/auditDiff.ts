/**
 * Cálculo de diffs estructurales entre dos snapshots de una entidad,
 * para el audit log expandido (V1.3 del roadmap maestro).
 *
 * Reglas:
 * - Sólo keys que cambian aparecen en el diff. Si un valor es igual
 *   antes y después, no se incluye (ahorra espacio en JSONB).
 * - Si un valor era undefined/null antes y existe después → `added`.
 * - Si existía antes y desaparece → `removed`.
 * - Si cambia → `before` + `after`.
 * - Las keys sensibles (passwordHash, taxId, iban, *Secret, *Token,
 *   *_encrypted) se redactan a "[REDACTED]".
 * - Decimal de Prisma se compara por valor de string (string(decimal)
 *   evita pérdida de precisión).
 */

const REDACT_KEYS = new Set<string>([
  'password',
  'passwordHash',
  'password_hash',
  'taxId',
  'tax_id',
  'iban',
  'currentHash',
  'previousHash',
  'current_hash',
  'previous_hash',
  'fnmtCertificate',
  'fnmt_certificate',
]);

const REDACT_SUFFIXES = ['Secret', 'Token', '_secret', '_token', '_encrypted'];

export function isSensitiveKey(key: string): boolean {
  if (REDACT_KEYS.has(key)) return true;
  return REDACT_SUFFIXES.some((suffix) => key.endsWith(suffix));
}

export type DiffEntry =
  | { type: 'added'; after: unknown }
  | { type: 'removed'; before: unknown }
  | { type: 'changed'; before: unknown; after: unknown };

export type Diff = Record<string, DiffEntry>;

function normalize(value: unknown): unknown {
  if (value === undefined) return null;
  if (value === null) return null;

  // Date → ISO string para comparación estable.
  if (value instanceof Date) return value.toISOString();

  // Prisma Decimal-like (objetos con toString que pintan número).
  // Detectamos por presencia del método `.toFixed` o `.s/d/e` interno.
  if (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { toFixed?: unknown }).toFixed === 'function'
  ) {
    return String(value);
  }

  return value;
}

function equalNormalized(a: unknown, b: unknown): boolean {
  const na = normalize(a);
  const nb = normalize(b);
  if (typeof na !== 'object' || typeof nb !== 'object' || na === null || nb === null) {
    return na === nb;
  }
  // Comparación estructural simple (suficiente para entidades planas).
  try {
    return JSON.stringify(na) === JSON.stringify(nb);
  } catch {
    return false;
  }
}

function redactValue(key: string, value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (isSensitiveKey(key)) return '[REDACTED]';
  return value;
}

/**
 * Devuelve un diff de las keys cambiadas entre `before` y `after`.
 * Las keys sensibles aparecen pero su valor se redacta.
 */
export function computeDiff(
  before: Record<string, unknown> | null | undefined,
  after: Record<string, unknown> | null | undefined,
): Diff {
  const diff: Diff = {};

  const beforeObj = before ?? {};
  const afterObj = after ?? {};

  const keys = new Set<string>([...Object.keys(beforeObj), ...Object.keys(afterObj)]);

  for (const key of keys) {
    const hadBefore = key in beforeObj && beforeObj[key] !== undefined;
    const hasAfter = key in afterObj && afterObj[key] !== undefined;

    if (hadBefore && hasAfter) {
      if (!equalNormalized(beforeObj[key], afterObj[key])) {
        diff[key] = {
          type: 'changed',
          before: redactValue(key, normalize(beforeObj[key])),
          after: redactValue(key, normalize(afterObj[key])),
        };
      }
    } else if (!hadBefore && hasAfter) {
      diff[key] = {
        type: 'added',
        after: redactValue(key, normalize(afterObj[key])),
      };
    } else if (hadBefore && !hasAfter) {
      diff[key] = {
        type: 'removed',
        before: redactValue(key, normalize(beforeObj[key])),
      };
    }
  }

  return diff;
}

/**
 * Cuenta el número de keys que cambiaron entre los dos snapshots.
 * Útil para decidir si vale la pena loggear (ignora updates no-op).
 */
export function countChangedKeys(diff: Diff): number {
  return Object.keys(diff).length;
}
