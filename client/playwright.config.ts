import { defineConfig, devices } from '@playwright/test';

/**
 * Playwright config para QA E2E de Gainora.
 *
 * Local: si ya tienes server (puerto 3001) y vite (puerto 5173) arrancados
 * a mano, los reutiliza (reuseExistingServer: true cuando NO CI).
 *
 * CI: arranca ambos automáticamente vía `webServer`. Cada uno debe responder
 * en su URL antes de que se ejecuten los tests. El job de CI provee la BD
 * Postgres como service container y carga el seed antes de arrancar.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false, // ejecutamos en serie para no chocar con el seed
  workers: 1,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  timeout: 30_000,

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    actionTimeout: 10_000,
    navigationTimeout: 15_000,
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: [
    {
      // Backend Express + Prisma. /api/health/live es liveness simple (200 si
      // el proceso responde, sin tocar DB). Usamos /live aquí porque /api/health
      // hace ping a Postgres y puede devolver 503 mientras se aplican migraciones
      // en el CI — bloqueaba el arranque de Playwright.
      command: 'npm run dev',
      cwd: '../server',
      url: 'http://localhost:3001/api/health/live',
      timeout: 120_000,
      reuseExistingServer: !process.env.CI,
      stdout: process.env.CI ? 'pipe' : 'ignore',
      stderr: 'pipe',
    },
    {
      // Frontend Vite dev server.
      command: 'npm run dev',
      url: 'http://localhost:5173',
      timeout: 60_000,
      reuseExistingServer: !process.env.CI,
      stdout: process.env.CI ? 'pipe' : 'ignore',
      stderr: 'pipe',
    },
  ],
});
