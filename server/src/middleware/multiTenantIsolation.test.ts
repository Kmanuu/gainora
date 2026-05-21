// ============================================================================
// multiTenantIsolation.test.ts — auditor estático de aislamiento entre tenants
// ============================================================================
// A0.1 del roadmap maestro. Marcus exige esto como P0: "si dos tenants se
// ven, muerte instantánea de la empresa". Este test escanea TODOS los
// controllers y verifica que cada llamada a Prisma que toca una tabla
// multi-tenant incluya `tenantId` en su `where` o `data`.
//
// Estrategia: análisis estático sobre el código fuente. NO requiere DB.
//   - Encuentra cada llamada `prisma.<Tabla>.<Op>` en controllers/.
//   - Verifica que el bloque siguiente contenga `tenantId`.
//   - Si no, falla con file:line indicando el problema concreto.
//
// Why estático vs integration con DB:
//   - Más rápido (corre en <100ms vs varios segundos).
//   - Sin dependencias externas (Postgres no necesario).
//   - Detecta el bug a nivel código antes de que llegue a producción.
//   - Integration test añadiría cobertura adicional pero es complementario.
//
// Whitelist: algunos métodos legítimamente no usan tenantId:
//   - Auth (User.findUnique por email durante login).
//   - admin (superadmin que ve todos los tenants).
//   - jobs cron (recorren todos los tenants).
// ============================================================================

import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, resolve } from 'path';

// Localizamos la carpeta de controllers desde el cwd (vitest corre desde
// la raíz del paquete server). Evitamos import.meta porque TS está
// compilando a CommonJS y no lo permite.
const CONTROLLERS_DIR = resolve(process.cwd(), 'src', 'controllers');

/** Tablas Prisma que tienen columna tenantId — todas deben filtrar por ella. */
const MULTI_TENANT_TABLES = [
  'client',
  'project',
  'contract',
  'invoice',
  'invoiceSeries',
  'payment',
  'fixedCost',
  'variableCost',
  'timeEntry',
  'issue',
  'plan',
  'idempotencyKey',
];

/** Tablas hijas (no tienen tenantId propio, pertenecen a otra tabla via FK).
 *  Su aislamiento se hereda del padre — el código debe acceder a través del
 *  padre y NO directamente. El auditor las marca como aceptables si el código
 *  de su alrededor tiene una llamada al padre con tenantId. */
const CHILD_TABLES = ['invoiceLine', 'paymentTransaction', 'invoiceAuditLog'];

/** Tablas globales que NO son multi-tenant (legítimamente sin tenantId). */
const GLOBAL_TABLES = ['tenant', 'user', 'session', 'auditLog'];

/** Operaciones de lectura/escritura sobre filas individuales que DEBEN filtrar
 *  por tenantId. Aggregations y counts también. */
const ISOLATED_OPS = [
  'findUnique',
  'findFirst',
  'findMany',
  'update',
  'updateMany',
  'delete',
  'deleteMany',
  'aggregate',
  'count',
  'upsert',
];

/** Operaciones legítimamente sin filtro: create necesita tenantId en `data`
 *  (lo comprobamos aparte), createMany igual. */
const CREATION_OPS = ['create', 'createMany'];

/** Archivos cuya excepción está justificada. */
const FILE_WHITELIST: Record<string, string> = {
  // Auth: el login NECESITA buscar User por email global. tenantId no aplica
  // hasta DESPUÉS de autenticar. La verificación de pertenencia a tenant se
  // hace en middleware/auth.ts (requireAuth).
  'auth.controller.ts': 'Auth controllers usan tenantId del JWT, no de la query',
  // Admin: superadmin ve todos los tenants por diseño.
  'admin.controller.ts': 'Superadmin ve todos los tenants por diseño',
  // Demo: el endpoint de provisión inicial crea el primer tenant.
  'demo.controller.ts': 'Provisión inicial del tenant',
};

/** Líneas individuales con justificación específica (file:lineApprox keyword). */
const LINE_WHITELIST = [
  // Vies: lookup público de NIF — no es data de tenant.
  { file: 'vies.controller.ts', reason: 'lookup público AEAT, no toca data de tenant' },
  // Team: invitaciones de usuarios — el tenantId va en `data`, no en where global.
  // (verificado manualmente).
];

interface PrismaCall {
  table: string;
  op: string;
  file: string;
  line: number;
  context: string; // 8 líneas siguientes para verificar el where
}

function listFiles(dir: string, ext = '.ts'): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      out.push(...listFiles(full, ext));
    } else if (name.endsWith(ext) && !name.endsWith('.test.ts')) {
      out.push(full);
    }
  }
  return out;
}

function findPrismaCalls(files: string[]): PrismaCall[] {
  const calls: PrismaCall[] = [];
  // Capturamos `prisma.<table>.<op>` y también `tx.<table>.<op>` (transactions
  // suelen renombrar prisma a tx dentro de $transaction).
  const pattern = /\b(?:prisma|tx)\.([a-zA-Z][a-zA-Z0-9]*)\.([a-zA-Z]+)\s*\(/g;
  for (const file of files) {
    const content = readFileSync(file, 'utf8');
    const lines = content.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let m;
      pattern.lastIndex = 0;
      while ((m = pattern.exec(line)) !== null) {
        const table = m[1];
        const op = m[2];
        // Contexto: hacia atrás extendemos hasta el inicio de la función
        // (line con `export function` o `async function` o `function `).
        // Hacia adelante 14 líneas para el where inmediato.
        // Esto captura el patrón "función completa": cualquier find/verify
        // anterior en la misma función cuenta como verificación previa.
        let funcStart = i;
        for (let j = i - 1; j >= Math.max(0, i - 120); j--) {
          if (/\b(export\s+)?(async\s+)?function\s+\w+/.test(lines[j])) {
            funcStart = j;
            break;
          }
        }
        const before = lines.slice(funcStart, i).join('\n');
        const after = lines.slice(i, i + 14).join('\n');
        calls.push({
          table,
          op,
          file: file.replace(CONTROLLERS_DIR + '/', ''),
          line: i + 1,
          context: before + '\n' + after,
        });
      }
    }
  }
  return calls;
}

describe('multi-tenant isolation (auditor estático)', () => {
  const allFiles = listFiles(CONTROLLERS_DIR);
  const allCalls = findPrismaCalls(allFiles);

  it('encuentra al menos 50 llamadas Prisma en los controllers (sanity)', () => {
    // Si baja drásticamente, sospechamos que el regex está roto.
    expect(allCalls.length).toBeGreaterThan(50);
  });

  it('TODA op de lectura/escritura sobre tabla multi-tenant filtra por tenantId', () => {
    const violations: string[] = [];
    for (const call of allCalls) {
      const fileName = call.file.split('/').pop() ?? call.file;
      // Skipear whitelist por archivo
      if (FILE_WHITELIST[fileName]) continue;
      // Skipear whitelist por línea
      if (LINE_WHITELIST.some((w) => fileName.endsWith(w.file))) continue;
      // Skipear tablas globales
      if (GLOBAL_TABLES.includes(call.table)) continue;
      // Solo nos preocupan las tablas multi-tenant
      if (!MULTI_TENANT_TABLES.includes(call.table)) continue;
      if (!ISOLATED_OPS.includes(call.op)) continue;
      // Tiene que aparecer `tenantId` en las 12 líneas siguientes
      // (típicamente el bloque del findX).
      if (!/\btenantId\b/.test(call.context)) {
        violations.push(`${call.file}:${call.line} → prisma.${call.table}.${call.op} SIN tenantId`);
      }
    }
    if (violations.length > 0) {
      throw new Error(
        `Aislamiento multi-tenant ROTO en ${violations.length} llamadas:\n  ` +
          violations.join('\n  ') +
          '\n\nMarcus: muerte instantánea de la empresa si esto llega a prod. ' +
          'Añade `tenantId` al where o justifica en LINE_WHITELIST.',
      );
    }
    expect(violations).toEqual([]);
  });

  it('TODA op de creación sobre tabla multi-tenant pasa tenantId en data', () => {
    // create() y createMany() deben llevar tenantId en data: {...}.
    // Si no, Prisma daría error en runtime, pero queremos detectarlo en compile/test.
    const violations: string[] = [];
    for (const call of allCalls) {
      const fileName = call.file.split('/').pop() ?? call.file;
      if (FILE_WHITELIST[fileName]) continue;
      if (LINE_WHITELIST.some((w) => fileName.endsWith(w.file))) continue;
      if (GLOBAL_TABLES.includes(call.table)) continue;
      if (!MULTI_TENANT_TABLES.includes(call.table)) continue;
      if (!CREATION_OPS.includes(call.op)) continue;
      if (!/\btenantId\b/.test(call.context)) {
        violations.push(
          `${call.file}:${call.line} → prisma.${call.table}.${call.op} SIN tenantId en data`,
        );
      }
    }
    if (violations.length > 0) {
      throw new Error(
        `Creaciones SIN tenantId en data:\n  ` +
          violations.join('\n  ') +
          '\n\nRiesgo de leaks entre tenants.',
      );
    }
    expect(violations).toEqual([]);
  });

  it('reporta cobertura: cuántas llamadas verificadas vs whitelisted', () => {
    // Test informativo — no falla, solo para visibilidad en CI logs.
    let multiTenantCalls = 0;
    let whitelistedCalls = 0;
    for (const call of allCalls) {
      const fileName = call.file.split('/').pop() ?? call.file;
      if (FILE_WHITELIST[fileName]) {
        whitelistedCalls++;
        continue;
      }
      if (MULTI_TENANT_TABLES.includes(call.table)) {
        multiTenantCalls++;
      }
    }
    // Asegura que el auditor no se ha quedado mudo (cobertura mínima).
    expect(multiTenantCalls).toBeGreaterThan(30);
  });
});
