/**
 * scripts/migrate-down.ts
 *
 * Aplica los down.sql en orden inverso a partir del estado actual del
 * directorio prisma/migrations. Cada migración tiene un down.sql al lado
 * de su migration.sql que deshace los cambios.
 *
 * Uso:
 *   tsx scripts/migrate-down.ts --to 20260428100000_verifactu_hash_chain
 *     Baja hasta dejar aplicada esa migración (inclusive).
 *
 *   tsx scripts/migrate-down.ts --to 0
 *     Baja todas las migraciones (DB queda vacía).
 *
 *   tsx scripts/migrate-down.ts --one
 *     Baja sólo la última migración aplicada.
 *
 *   tsx scripts/migrate-down.ts --dry-run
 *     Muestra el SQL que ejecutaría, sin tocar la DB.
 *
 * Requiere DATABASE_URL en env. Para reversión completa segura:
 *   1. Hacer dump antes (`./scripts/backup-and-verify.sh`).
 *   2. Confirmar el plan en --dry-run.
 *   3. Ejecutar sin --dry-run.
 */
import 'dotenv/config';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { parseArgs, planRollback } from './migrateDownCore';

const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'prisma', 'migrations');

interface MigrationRow {
  migration_name: string;
  finished_at: Date | null;
  rolled_back_at: Date | null;
}

async function listAppliedMigrations(pool: Pool): Promise<string[]> {
  const res = await pool.query<MigrationRow>(
    `SELECT migration_name, finished_at, rolled_back_at
       FROM "_prisma_migrations"
      WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL
   ORDER BY finished_at ASC`,
  );
  return res.rows.map((r) => r.migration_name);
}

async function readDownSql(migrationName: string): Promise<string | null> {
  const downPath = path.join(MIGRATIONS_DIR, migrationName, 'down.sql');
  try {
    return await fs.readFile(downPath, 'utf8');
  } catch {
    return null;
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));

  if (!process.env.DATABASE_URL) {
    console.error('❌ Falta DATABASE_URL en el entorno.');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  try {
    const applied = await listAppliedMigrations(pool);
    if (applied.length === 0) {
      console.log('ℹ️  No hay migraciones aplicadas. Nada que bajar.');
      return;
    }

    let toRollback: string[];
    try {
      toRollback = planRollback(applied, args);
    } catch (err) {
      console.error(`❌ ${(err as Error).message}`);
      process.exit(1);
    }

    if (toRollback.length === 0) {
      console.log('ℹ️  No hay migraciones que bajar respecto al objetivo.');
      return;
    }

    console.log(
      `🔻 Plan de rollback (${toRollback.length} migración${
        toRollback.length === 1 ? '' : 'es'
      }, orden inverso):`,
    );
    for (const m of toRollback) console.log(`   - ${m}`);

    if (args.dryRun) {
      console.log('\n📄 DRY-RUN — SQL que se ejecutaría:\n');
      for (const m of toRollback) {
        const sql = await readDownSql(m);
        console.log(`--- ${m} ---`);
        console.log(sql ?? '(sin down.sql — saltaría con warning)');
        console.log('');
      }
      return;
    }

    for (const migrationName of toRollback) {
      const sql = await readDownSql(migrationName);
      if (!sql) {
        console.warn(`⚠️  Sin down.sql para ${migrationName}, saltando. Revísalo a mano.`);
        continue;
      }
      console.log(`\n🔻 Aplicando DOWN de ${migrationName}…`);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(sql);
        await client.query(
          `UPDATE "_prisma_migrations"
              SET rolled_back_at = NOW()
            WHERE migration_name = $1`,
          [migrationName],
        );
        await client.query('COMMIT');
        console.log(`✅ ${migrationName} revertida.`);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error(`❌ Falló rollback de ${migrationName}:`, err);
        throw err;
      } finally {
        client.release();
      }
    }

    console.log('\n✅ Rollback completado.');
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
