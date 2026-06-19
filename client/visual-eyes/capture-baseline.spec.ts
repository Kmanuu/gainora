/* eslint-disable @typescript-eslint/no-floating-promises */
// ============================================================================
// capture-baseline.spec.ts — "Ojos" automáticos para el agente
// ============================================================================
// Captura screenshots de cada página principal y los guarda en
// `visual-eyes/snapshots/<page>/<timestamp>.png`.
//
// Uso:
//   PHASE=baseline npx playwright test visual-eyes/  → captura baseline
//   PHASE=after    npx playwright test visual-eyes/  → captura después de cambios
//   node visual-eyes/diff-report.mjs                  → compara baseline vs after
//
// Login automático con usuario seed: owner@agencia-demo.com / password123
// ============================================================================

import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';

const PHASE = process.env.PHASE ?? 'snapshot';
const SNAPSHOTS_DIR = path.join(process.cwd(), 'visual-eyes', 'snapshots');

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
];

// Páginas accesibles SIN login
const PUBLIC_PAGES = [
  { slug: 'landing', url: '/' },
  { slug: 'login', url: '/login' },
  { slug: 'register', url: '/register' },
  { slug: 'legal-privacy', url: '/privacy' },
  { slug: 'legal-terms', url: '/terms' },
];

// Páginas que requieren login
const PRIVATE_PAGES = [
  { slug: 'dashboard', url: '/dashboard' },
  { slug: 'clientes', url: '/clientes' },
  { slug: 'proyectos', url: '/proyectos' },
  { slug: 'planes', url: '/planes' },
  { slug: 'cobros', url: '/cobros' },
  { slug: 'facturas', url: '/facturas' },
  { slug: 'horas', url: '/horas' },
  { slug: 'costes-fijos', url: '/costes-fijos' },
  { slug: 'costes-variables', url: '/costes-variables' },
  { slug: 'informes', url: '/informes' },
  { slug: 'ayuda', url: '/ayuda' },
  { slug: 'ajustes', url: '/ajustes' },
  { slug: 'lab-index', url: '/lab' },
];

function saveDir(slug: string, viewport: string): string {
  const dir = path.join(SNAPSHOTS_DIR, PHASE, viewport, slug);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

async function snap(page: Page, slug: string, viewport: string) {
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  // espera animaciones/skeletons
  await page.waitForTimeout(500);
  const dir = saveDir(slug, viewport);
  const file = path.join(dir, 'full.png');
  await page.screenshot({ path: file, fullPage: true });
  console.log(`📸 ${PHASE}/${viewport}/${slug}`);
}

async function login(page: Page) {
  // Marca onboarding como visto ANTES de cargar para que no aparezca el modal
  await page.goto('/login');
  await page.evaluate(() => {
    localStorage.setItem('hp_onboarding_done', JSON.stringify({ main: true }));
  });
  await page.fill('input[type="email"]', 'owner@agencia-demo.com');
  await page.fill('input[type="password"]', 'password123');
  await page.click('button[type="submit"]');
  await page.waitForURL(/\/dashboard/, { timeout: 10_000 });
  await page.waitForTimeout(800);
}

for (const vp of VIEWPORTS) {
  test.describe(`Snapshots ${PHASE} — ${vp.name}`, () => {
    test.use({ viewport: { width: vp.width, height: vp.height } });

    test('páginas públicas', async ({ page }) => {
      for (const p of PUBLIC_PAGES) {
        await page.goto(p.url);
        await snap(page, p.slug, vp.name);
      }
    });

    test('páginas privadas (con login)', async ({ page }) => {
      await login(page);
      for (const p of PRIVATE_PAGES) {
        await page.goto(p.url);
        await snap(page, p.slug, vp.name);
      }
    });
  });
}

// eslint-disable-next-line @typescript-eslint/no-unused-expressions
expect; // silencia lint
