/**
 * Funciones puras del script migrate-down. Separadas en módulo para
 * poder testearlas sin tocar la DB ni el filesystem.
 */

export interface ParsedArgs {
  to?: string;
  one?: boolean;
  dryRun?: boolean;
}

export function parseArgs(argv: string[]): ParsedArgs {
  const out: ParsedArgs = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--to') out.to = argv[++i];
    else if (a === '--one') out.one = true;
    else if (a === '--dry-run') out.dryRun = true;
  }
  return out;
}

/**
 * Dado el conjunto de migraciones aplicadas (orden de aplicación) y los
 * args parseados, devuelve la lista de migraciones a deshacer en orden
 * inverso (de la más nueva a la más antigua).
 *
 * Lanza Error si los args son contradictorios o el target no existe.
 */
export function planRollback(applied: string[], args: ParsedArgs): string[] {
  if (applied.length === 0) return [];

  if (args.one) {
    return [applied[applied.length - 1]!];
  }

  if (args.to === '0') {
    return [...applied].reverse();
  }

  if (args.to) {
    const idx = applied.indexOf(args.to);
    if (idx === -1) {
      throw new Error(`Migración objetivo no encontrada o no aplicada: ${args.to}`);
    }
    return applied.slice(idx + 1).reverse();
  }

  throw new Error('Falta argumento. Usa --to <migration> | --to 0 | --one | --dry-run');
}
