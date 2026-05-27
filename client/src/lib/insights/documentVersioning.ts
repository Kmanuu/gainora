// ============================================================================
// documentVersioning.ts — Versionado de documentos (facturas, contratos, etc.)
// ============================================================================
// Cada vez que se edita una factura o un contrato, guardamos un snapshot.
// Este servicio gestiona la lista de versiones y permite reconstruir el diff
// entre dos versiones.
// ============================================================================

export interface DocumentVersion<T extends object> {
  versionId: string;
  /** YYYY-MM-DDTHH:MM:SSZ */
  createdAt: string;
  /** Quién hizo el cambio. */
  authorId: string;
  authorName: string;
  /** Snapshot completo del documento. */
  snapshot: T;
  /** Comentario opcional. */
  changeNote?: string;
}

export interface VersionDiff {
  field: string;
  /** valor anterior — undefined si era nuevo. */
  oldValue: unknown;
  /** valor nuevo — undefined si se borró. */
  newValue: unknown;
}

// ---- helpers --------------------------------------------------------------

function isPlainObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function diffObjects(
  a: Record<string, unknown> | undefined,
  b: Record<string, unknown> | undefined,
  prefix = '',
): VersionDiff[] {
  const diffs: VersionDiff[] = [];
  const keys = new Set<string>([...Object.keys(a ?? {}), ...Object.keys(b ?? {})]);
  for (const key of keys) {
    const path = prefix ? `${prefix}.${key}` : key;
    const av = a?.[key];
    const bv = b?.[key];
    if (isPlainObject(av) || isPlainObject(bv)) {
      if (isPlainObject(av) && isPlainObject(bv)) {
        diffs.push(...diffObjects(av, bv, path));
      } else {
        // Uno es objeto, el otro undefined — expandir el objeto
        const obj = (isPlainObject(av) ? av : bv) as Record<string, unknown>;
        diffs.push(
          ...diffObjects(
            isPlainObject(av) ? av : undefined,
            isPlainObject(bv) ? bv : undefined,
            path,
          ),
        );
        // Si todas las subkeys son nuevas, igualmente añadimos un diff por cada
        if (!isPlainObject(av) && Object.keys(obj).length === 0) {
          diffs.push({ field: path, oldValue: av, newValue: bv });
        }
      }
    } else if (JSON.stringify(av) !== JSON.stringify(bv)) {
      diffs.push({ field: path, oldValue: av, newValue: bv });
    }
  }
  return diffs;
}

// ---- API ------------------------------------------------------------------

/** Calcula el diff entre dos versiones de un documento. */
export function computeDiff<T extends object>(
  oldVersion: DocumentVersion<T> | undefined,
  newVersion: DocumentVersion<T>,
): VersionDiff[] {
  if (!oldVersion) {
    // Primera versión: cada campo es "nuevo"
    return Object.entries(newVersion.snapshot).map(([field, value]) => ({
      field,
      oldValue: undefined,
      newValue: value,
    }));
  }
  return diffObjects(
    oldVersion.snapshot as unknown as Record<string, unknown>,
    newVersion.snapshot as unknown as Record<string, unknown>,
  );
}

/** Calcula el diff entre dos versiones específicas dentro de una historia. */
export function compareVersions<T extends object>(
  history: DocumentVersion<T>[],
  versionA: string,
  versionB: string,
): VersionDiff[] {
  const a = history.find((v) => v.versionId === versionA);
  const b = history.find((v) => v.versionId === versionB);
  if (!a || !b) return [];
  return diffObjects(
    a.snapshot as unknown as Record<string, unknown>,
    b.snapshot as unknown as Record<string, unknown>,
  );
}

/** Reconstruye la timeline mostrando # cambios entre cada versión. */
export interface TimelineEntry<T extends object> {
  version: DocumentVersion<T>;
  /** Diferencias respecto a la versión anterior. */
  diffs: VersionDiff[];
}

export function buildTimeline<T extends object>(history: DocumentVersion<T>[]): TimelineEntry<T>[] {
  const sorted = [...history].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return sorted.map((v, i) => ({
    version: v,
    diffs: computeDiff(sorted[i - 1], v),
  }));
}

/** Devuelve la versión activa (la última cronológicamente). */
export function getCurrentVersion<T extends object>(
  history: DocumentVersion<T>[],
): DocumentVersion<T> | null {
  if (history.length === 0) return null;
  return [...history].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]!;
}
