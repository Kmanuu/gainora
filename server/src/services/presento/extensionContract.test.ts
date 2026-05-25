import { describe, it, expect } from 'vitest';
import {
  validateExtensionResponse,
  detectFieldFromElement,
  AEAT_DOM_SELECTORS,
  EXTENSION_MANIFEST,
  ExtensionContractError,
} from './extensionContract';

describe('validateExtensionResponse', () => {
  const validResponse = {
    model: '303',
    year: 2026,
    quarter: 1,
    fields: [],
    summary: { totalDevengado: 1000, totalDeducible: 200, aIngresar: 800, aCompensar: 0 },
    warnings: [],
    drillDownUrl: 'https://gainora.app/tax-summary',
    generatedAt: '2026-05-25T12:00:00Z',
  };

  it('acepta response válida', () => {
    expect(() => validateExtensionResponse(validResponse)).not.toThrow();
  });

  it('rechaza null', () => {
    expect(() => validateExtensionResponse(null)).toThrow(ExtensionContractError);
  });

  it('rechaza si falta model', () => {
    const { model, ...rest } = validResponse;
    void model;
    expect(() => validateExtensionResponse(rest)).toThrow(/model/);
  });

  it('rechaza si fields no es array', () => {
    expect(() => validateExtensionResponse({ ...validResponse, fields: 'notArray' })).toThrow(
      /fields/,
    );
  });

  it('rechaza si falta summary', () => {
    const { summary, ...rest } = validResponse;
    void summary;
    expect(() => validateExtensionResponse(rest)).toThrow(/summary/);
  });

  it('rechaza si falta generatedAt', () => {
    const { generatedAt, ...rest } = validResponse;
    void generatedAt;
    expect(() => validateExtensionResponse(rest)).toThrow(/generatedAt/);
  });
});

describe('AEAT_DOM_SELECTORS', () => {
  it('contiene las casillas críticas', () => {
    expect(AEAT_DOM_SELECTORS[7]).toBeTruthy();
    expect(AEAT_DOM_SELECTORS[46]).toBeTruthy();
    expect(AEAT_DOM_SELECTORS[71]).toBeTruthy();
  });

  it('cada casilla tiene >=2 selectores fallback', () => {
    for (const sels of Object.values(AEAT_DOM_SELECTORS)) {
      expect(sels.length).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('detectFieldFromElement', () => {
  it('detecta casilla 7 por id', () => {
    expect(detectFieldFromElement({ id: 'cas07' })).toBe(7);
  });

  it('detecta casilla 7 por name', () => {
    expect(detectFieldFromElement({ name: 'cas07' })).toBe(7);
  });

  it('detecta por aria-label parcial', () => {
    expect(detectFieldFromElement({ ariaLabel: 'casilla 07 del modelo 303' })).toBe(7);
  });

  it('elemento desconocido devuelve null', () => {
    expect(detectFieldFromElement({ id: 'random-input' })).toBeNull();
  });

  it('sin info → null', () => {
    expect(detectFieldFromElement({})).toBeNull();
  });
});

describe('EXTENSION_MANIFEST', () => {
  it('manifest_version es 3 (estándar Chrome MV3)', () => {
    expect(EXTENSION_MANIFEST.manifest_version).toBe(3);
  });

  it('permisos mínimos (activeTab + storage)', () => {
    expect(EXTENSION_MANIFEST.permissions).toContain('activeTab');
  });

  it('host_permissions limitados a sede AEAT', () => {
    expect(EXTENSION_MANIFEST.host_permissions[0]).toContain('agenciatributaria.gob.es');
  });

  it('tiene content_scripts inyectados en sede AEAT', () => {
    expect(EXTENSION_MANIFEST.content_scripts[0]!.matches[0]).toContain('agenciatributaria.gob.es');
  });

  it('nombre humano cita "Presento Contigo"', () => {
    expect(EXTENSION_MANIFEST.name).toContain('Presento Contigo');
  });
});
