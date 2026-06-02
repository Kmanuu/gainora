// Fallback env vars for tests running without a .env file (e.g. Routines, local without setup).
// CI sets these via workflow env; these defaults only apply when they're missing.
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL = 'postgresql://gainora:gainora_dev@localhost:5432/gainora_test';
}
if (!process.env.JWT_SECRET) {
  process.env.JWT_SECRET = 'vitest-fallback-secret-at-least-32-chars-for-tests';
}
if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = 'test';
}
