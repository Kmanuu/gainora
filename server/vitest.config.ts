import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Env var defaults for environments without a .env file (Routines, fresh clones).
    // CI overrides these via workflow env: blocks. Real secrets are never committed.
    env: {
      DATABASE_URL:
        process.env.DATABASE_URL ??
        'postgresql://gainora:gainora_dev@localhost:5432/gainora_dev',
      JWT_SECRET: process.env.JWT_SECRET ?? 'ci-test-secret-min-32-chars-for-jwt-tests',
    },
  },
});
