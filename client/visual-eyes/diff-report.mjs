#!/usr/bin/env node
/* eslint-disable */
// ============================================================================
// diff-report.mjs — Compara baseline/ vs after/ y genera reporte de cambios
// ============================================================================
// No usa librerías de visual diff sofisticadas (mantenemos 0€ presupuesto).
// Compara tamaño + hash MD5 + bytes diferentes byte a byte → genera reporte
// que el agente LLM puede leer en consola.
//
// Uso:
//   node visual-eyes/diff-report.mjs
//   → escribe visual-eyes/REPORT.md con tabla de cambios
// ============================================================================

import { readFileSync, readdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const ROOT = join(process.cwd(), 'visual-eyes', 'snapshots');
const BASELINE = join(ROOT, 'baseline');
const AFTER = join(ROOT, 'after');

if (!existsSync(BASELINE)) {
  console.error('❌ No existe visual-eyes/snapshots/baseline. Captura primero con PHASE=baseline npx playwright test visual-eyes/');
  process.exit(1);
}
if (!existsSync(AFTER)) {
  console.error('❌ No existe visual-eyes/snapshots/after. Captura tras cambios con PHASE=after npx playwright test visual-eyes/');
  process.exit(1);
}

function hashFile(p) {
  return createHash('md5').update(readFileSync(p)).digest('hex');
}

function walk(dir) {
  const out = [];
  function rec(d, rel) {
    for (const entry of readdirSync(d)) {
      const full = join(d, entry);
      const r = join(rel, entry);
      const s = statSync(full);
      if (s.isDirectory()) rec(full, r);
      else out.push({ full, rel: r, size: s.size });
    }
  }
  rec(dir, '');
  return out;
}

const beFiles = walk(BASELINE);
const afFiles = walk(AFTER);

const beMap = new Map(beFiles.map((f) => [f.rel, f]));
const afMap = new Map(afFiles.map((f) => [f.rel, f]));

const rows = [];

for (const [rel, be] of beMap) {
  const af = afMap.get(rel);
  if (!af) {
    rows.push({ rel, status: '❌ desaparecido', change: 'desapareció en after' });
    continue;
  }
  const hashBe = hashFile(be.full);
  const hashAf = hashFile(af.full);
  if (hashBe === hashAf) {
    rows.push({ rel, status: '✅ igual', change: '—' });
  } else {
    const sizeDelta = af.size - be.size;
    const pct = ((Math.abs(sizeDelta) / Math.max(1, be.size)) * 100).toFixed(1);
    rows.push({
      rel,
      status: '🟡 cambió',
      change: `${sizeDelta >= 0 ? '+' : ''}${sizeDelta} bytes (${pct}%)`,
    });
  }
}
for (const [rel] of afMap) {
  if (!beMap.has(rel)) rows.push({ rel, status: '🆕 nuevo', change: 'apareció en after' });
}

rows.sort((a, b) => a.rel.localeCompare(b.rel));

const changed = rows.filter((r) => r.status !== '✅ igual');
const lines = [];
lines.push('# Visual diff report');
lines.push('');
lines.push(`- Total snapshots: **${rows.length}**`);
lines.push(`- Sin cambios: **${rows.length - changed.length}**`);
lines.push(`- Cambiados/nuevos/borrados: **${changed.length}**`);
lines.push('');
lines.push('## Detalle');
lines.push('');
lines.push('| Snapshot | Estado | Cambio |');
lines.push('|---|---|---|');
for (const r of rows) {
  lines.push(`| \`${r.rel}\` | ${r.status} | ${r.change} |`);
}
const md = lines.join('\n') + '\n';
const out = join(process.cwd(), 'visual-eyes', 'REPORT.md');
writeFileSync(out, md);

console.log(`📊 ${rows.length} snapshots — ${changed.length} cambiados`);
console.log(`✍️  Reporte: ${out}`);

if (changed.length > 0) {
  console.log('\nCambios:');
  for (const r of changed) console.log(`  ${r.status}  ${r.rel}  (${r.change})`);
}
