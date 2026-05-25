import { describe, it, expect, vi } from 'vitest';
import { retryWithBackoff, isTransientError, RetryExhaustedError } from './retryWithBackoff';

const noopSleep = vi.fn(async () => {});
const constRandom = () => 0;

describe('retryWithBackoff', () => {
  it('devuelve el resultado al primer intento si OK', async () => {
    const fn = vi.fn(async () => 'ok');
    const result = await retryWithBackoff(fn, { sleep: noopSleep });
    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(noopSleep).not.toHaveBeenCalled();
  });

  it('reintenta hasta éxito', async () => {
    let calls = 0;
    const fn = vi.fn(async () => {
      calls++;
      if (calls < 3) throw new Error('transitorio');
      return 'éxito tras 3 intentos';
    });
    const result = await retryWithBackoff(fn, {
      sleep: noopSleep,
      random: constRandom,
    });
    expect(result).toBe('éxito tras 3 intentos');
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('lanza RetryExhaustedError tras maxAttempts fallos', async () => {
    const fn = vi.fn(async () => {
      throw new Error('siempre falla');
    });
    await expect(
      retryWithBackoff(fn, {
        sleep: noopSleep,
        maxAttempts: 3,
        random: constRandom,
      }),
    ).rejects.toThrow(RetryExhaustedError);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('RetryExhaustedError preserva el último error', async () => {
    const originalErr = new Error('último');
    const fn = vi.fn(async () => {
      throw originalErr;
    });
    try {
      await retryWithBackoff(fn, { sleep: noopSleep, maxAttempts: 2 });
      expect.fail('Debería haber lanzado');
    } catch (err) {
      expect(err).toBeInstanceOf(RetryExhaustedError);
      expect((err as RetryExhaustedError).lastError).toBe(originalErr);
      expect((err as RetryExhaustedError).attempts).toBe(2);
    }
  });

  it('respeta shouldRetry — si devuelve false, lanza inmediatamente', async () => {
    const fn = vi.fn(async () => {
      throw new Error('determinista');
    });
    await expect(
      retryWithBackoff(fn, {
        sleep: noopSleep,
        maxAttempts: 5,
        shouldRetry: () => false,
      }),
    ).rejects.toThrow('determinista');
    expect(fn).toHaveBeenCalledTimes(1); // sin retry
  });

  it('aplica backoff exponencial: 1s → 2s → 4s', async () => {
    const fn = vi.fn(async () => {
      throw new Error('x');
    });
    const sleep = vi.fn(async () => {});
    await expect(
      retryWithBackoff(fn, {
        sleep,
        maxAttempts: 4,
        initialDelayMs: 1000,
        backoffFactor: 2,
        jitterMs: 0,
      }),
    ).rejects.toThrow(RetryExhaustedError);
    expect(sleep).toHaveBeenCalledTimes(3); // 4 attempts → 3 sleeps
    const calls = sleep.mock.calls as unknown as [number][];
    expect(calls[0]![0]).toBe(1000);
    expect(calls[1]![0]).toBe(2000);
    expect(calls[2]![0]).toBe(4000);
  });

  it('expone número de intento al callback', async () => {
    const attempts: number[] = [];
    const fn = vi.fn(async ({ attempt }: { attempt: number }) => {
      attempts.push(attempt);
      throw new Error('x');
    });
    await expect(retryWithBackoff(fn, { sleep: noopSleep, maxAttempts: 3 })).rejects.toThrow();
    expect(attempts).toEqual([1, 2, 3]);
  });
});

describe('isTransientError', () => {
  it('500 → transient', () => {
    expect(isTransientError({ statusCode: 500 })).toBe(true);
    expect(isTransientError({ statusCode: 503 })).toBe(true);
    expect(isTransientError({ statusCode: 599 })).toBe(true);
  });

  it('408, 429 → transient', () => {
    expect(isTransientError({ statusCode: 408 })).toBe(true);
    expect(isTransientError({ statusCode: 429 })).toBe(true);
  });

  it('400, 401, 403, 404 → NO transient', () => {
    expect(isTransientError({ statusCode: 400 })).toBe(false);
    expect(isTransientError({ statusCode: 401 })).toBe(false);
    expect(isTransientError({ statusCode: 403 })).toBe(false);
    expect(isTransientError({ statusCode: 404 })).toBe(false);
  });

  it('statusCode null o undefined → transient (network/timeout)', () => {
    expect(isTransientError({ statusCode: null })).toBe(true);
    expect(isTransientError({ statusCode: undefined })).toBe(true);
    expect(isTransientError({})).toBe(true);
  });

  it('null o no-objeto → NO transient', () => {
    expect(isTransientError(null)).toBe(false);
    expect(isTransientError('string')).toBe(false);
    expect(isTransientError(42)).toBe(false);
  });
});

describe('retryWithBackoff + isTransientError integration', () => {
  it('reintenta 500, no reintenta 400', async () => {
    let calls = 0;
    const fn = vi.fn(async () => {
      calls++;
      if (calls === 1) throw { statusCode: 500, message: 'AEAT cae' };
      if (calls === 2) throw { statusCode: 400, message: 'XML malo' };
      return 'no llega';
    });
    await expect(
      retryWithBackoff(fn, {
        sleep: noopSleep,
        shouldRetry: (e) => isTransientError(e),
      }),
    ).rejects.toEqual({ statusCode: 400, message: 'XML malo' });
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
