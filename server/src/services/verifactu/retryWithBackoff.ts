// ============================================================================
// retryWithBackoff.ts — reintento con backoff exponencial + jitter
// ============================================================================
// PLAN_MARATON ola 3.3 — la AEAT puede caerse, devolver 500, timeout, o
// rechazar por colapso temporal. Para 99.99% fiabilidad de la entrega final,
// reintentamos con backoff exponencial (1s, 2s, 4s, ...) más jitter
// aleatorio para evitar thundering herd cuando AEAT vuelve a la vida.
//
// Marcus exige: idempotency en el endpoint Verifactu (mismo currentHash
// produce mismo resultado). Cumplido por el cliente al usar siempre el
// mismo XML — la huella es determinista.
//
// Función PURA — no toca DB, no toca cron, no tiene side effects salvo el
// `attemptFn` que recibe. Los tests usan attemptFn mockeados.
// ============================================================================

export interface RetryOptions {
  /** Número máximo de intentos (incluye el primero). Default 4. */
  maxAttempts?: number;
  /** Delay inicial en ms. Default 1000. */
  initialDelayMs?: number;
  /** Factor de multiplicación. Default 2. */
  backoffFactor?: number;
  /** Jitter máximo en ms (0..jitterMs). Default 250. */
  jitterMs?: number;
  /** Función para sleep — inyectable para tests. */
  sleep?: (ms: number) => Promise<void>;
  /** Función random — inyectable para tests deterministas. */
  random?: () => number;
  /** Predicado opcional: dado un error, devolver true si conviene reintentar.
   *  Si devuelve false, NO se reintenta y se lanza inmediatamente.
   *  Default: reintentar siempre. */
  shouldRetry?: (err: unknown, attempt: number) => boolean;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface AttemptInfo {
  attempt: number;
}

export class RetryExhaustedError extends Error {
  constructor(
    public readonly attempts: number,
    public readonly lastError: unknown,
  ) {
    super(
      `Reintentos agotados tras ${attempts} intentos. Último error: ${
        lastError instanceof Error ? lastError.message : String(lastError)
      }`,
    );
  }
}

/**
 * Reintenta `attemptFn` con backoff exponencial + jitter hasta `maxAttempts`.
 * Si todos fallan, lanza RetryExhaustedError con el último error.
 */
export async function retryWithBackoff<T>(
  attemptFn: (info: AttemptInfo) => Promise<T>,
  options: RetryOptions = {},
): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 4;
  const initialDelayMs = options.initialDelayMs ?? 1000;
  const backoffFactor = options.backoffFactor ?? 2;
  const jitterMs = options.jitterMs ?? 250;
  const sleep = options.sleep ?? defaultSleep;
  const random = options.random ?? Math.random;
  const shouldRetry = options.shouldRetry ?? (() => true);

  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await attemptFn({ attempt });
    } catch (err) {
      lastError = err;
      if (attempt === maxAttempts) break;
      if (!shouldRetry(err, attempt)) {
        throw err;
      }
      const baseDelay = initialDelayMs * Math.pow(backoffFactor, attempt - 1);
      const jitter = Math.floor(random() * jitterMs);
      await sleep(baseDelay + jitter);
    }
  }
  throw new RetryExhaustedError(maxAttempts, lastError);
}

/**
 * Helper específico para reintentar envíos Verifactu. Solo reintenta si el
 * error es transitorio (5xx, timeout, network). NO reintenta 4xx — son
 * errores deterministas que volverían a fallar.
 */
export function isTransientError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const anyErr = err as { statusCode?: number | null; message?: string };
  // SoapTransportError con statusCode null = timeout o network → reintentar
  if (anyErr.statusCode === null || anyErr.statusCode === undefined) return true;
  // 5xx → reintentar
  if (anyErr.statusCode >= 500 && anyErr.statusCode <= 599) return true;
  // 408 Request Timeout
  if (anyErr.statusCode === 408) return true;
  // 429 Too Many Requests
  if (anyErr.statusCode === 429) return true;
  // 4xx → no reintentar (error del payload, deterministic)
  return false;
}
