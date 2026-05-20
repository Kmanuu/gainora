import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { isViesStrict, validateVatNumber } from './vies.js';

// ============================================================================
// isViesStrict — lectura del flag
// ============================================================================
describe('isViesStrict', () => {
  const original = process.env.VIES_STRICT;
  afterEach(() => {
    process.env.VIES_STRICT = original;
  });

  it('por defecto (no env) es false', () => {
    delete process.env.VIES_STRICT;
    expect(isViesStrict()).toBe(false);
  });

  it('"true" → true (case insensitive)', () => {
    process.env.VIES_STRICT = 'true';
    expect(isViesStrict()).toBe(true);
    process.env.VIES_STRICT = 'TRUE';
    expect(isViesStrict()).toBe(true);
  });

  it('"false" o cualquier otra cosa → false', () => {
    process.env.VIES_STRICT = 'false';
    expect(isViesStrict()).toBe(false);
    process.env.VIES_STRICT = 'no';
    expect(isViesStrict()).toBe(false);
    process.env.VIES_STRICT = '1';
    expect(isViesStrict()).toBe(false);
  });
});

// ============================================================================
// validateVatNumber — limpieza, validación local y llamada a la API
// ============================================================================
describe('validateVatNumber', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('rechaza localmente si el prefijo no llega a 2 caracteres (fallback)', async () => {
    const r = await validateVatNumber('1');
    expect(r.valid).toBe(false);
    expect(r.source).toBe('fallback');
  });

  it('rechaza localmente si el número (sin prefijo) es demasiado corto', async () => {
    const r = await validateVatNumber('ES12');
    expect(r.valid).toBe(false);
    expect(r.source).toBe('fallback');
  });

  it('limpia espacios y guiones del input antes de validar', async () => {
    // No llamamos a la API: usamos un input mal formado para forzar fallback
    // y verificamos que el clean se aplicó. "ES 12 34" → "ES1234" → vatNumber "1234" (válido en len)
    // No mockeamos fetch: la llamada real probablemente falle por sandbox; aceptamos source=fallback.
    const r = await validateVatNumber('  e s - 1 2 3 4 ');
    expect(r.countryCode).toBe('ES');
    expect(r.vatNumber).toBe('1234');
  });

  it('cuando la API responde valid=true, devuelve valid=true + source=vies', async () => {
    const fetchSpy = vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          valid: true,
          name: 'EMPRESA EJEMPLO SL',
          address: 'CALLE FALSA 123, MADRID',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    const r = await validateVatNumber('ESB12345678');
    expect(r.valid).toBe(true);
    expect(r.source).toBe('vies');
    expect(r.countryCode).toBe('ES');
    expect(r.vatNumber).toBe('B12345678');
    expect(r.name).toBe('EMPRESA EJEMPLO SL');
    expect(fetchSpy).toHaveBeenCalledOnce();
  });

  it('cuando la API responde valid=false → valid=false + source=vies', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ valid: false, name: null, address: null }), { status: 200 }),
    );
    const r = await validateVatNumber('FR99999999999');
    expect(r.valid).toBe(false);
    expect(r.source).toBe('vies');
  });

  it('admite el formato alternativo isValid/traderName/traderAddress', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          isValid: true,
          traderName: 'TRADER GMBH',
          traderAddress: 'BERLIN',
        }),
        { status: 200 },
      ),
    );
    const r = await validateVatNumber('DE123456789');
    expect(r.valid).toBe(true);
    expect(r.name).toBe('TRADER GMBH');
    expect(r.address).toBe('BERLIN');
  });

  it('convierte name/address === "---" a null', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ valid: true, name: '---', address: '---' }), { status: 200 }),
    );
    const r = await validateVatNumber('ESB12345678');
    expect(r.name).toBeNull();
    expect(r.address).toBeNull();
  });

  it('si la API devuelve status no-OK → source=fallback', async () => {
    vi.spyOn(global, 'fetch').mockResolvedValue(
      new Response('Service Unavailable', { status: 503 }),
    );
    const r = await validateVatNumber('ESB12345678');
    expect(r.valid).toBe(false);
    expect(r.source).toBe('fallback');
  });

  it('si fetch lanza (red caída, timeout) → source=fallback (no propaga)', async () => {
    vi.spyOn(global, 'fetch').mockRejectedValue(new Error('Network down'));
    const r = await validateVatNumber('ESB12345678');
    expect(r.valid).toBe(false);
    expect(r.source).toBe('fallback');
  });

  it('envía POST con countryCode y vatNumber separados en el body', async () => {
    const fetchSpy = vi
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ valid: true }), { status: 200 }));
    await validateVatNumber('ITB99999999');
    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    const body = JSON.parse(init.body as string);
    expect(body).toEqual({ countryCode: 'IT', vatNumber: 'B99999999' });
  });
});
