// ============================================================================
// tenantSettings.test.ts — Garantías de merge de tenant.settings
// ============================================================================
// Si esto falla, los usuarios pueden:
//   - perder onboardingDoneAt al guardar billing,
//   - ver tachados sus overrides anuales del 130,
//   - reaparecerles el wizard cada vez que cambian su nombre fiscal.
// ============================================================================

import { describe, it, expect } from 'vitest';
import { mergeTenantSettings } from './tenantSettings.js';

describe('mergeTenantSettings — billing', () => {
  it('crea billing si no había', () => {
    const out = mergeTenantSettings({}, { billing: { iban: 'ES00' } });
    expect(out.billing).toEqual({ iban: 'ES00' });
  });

  it('fusiona con billing previo sin perder claves no enviadas', () => {
    const out = mergeTenantSettings(
      { billing: { iban: 'ES00', address: 'C/ Mayor 1' } },
      { billing: { iban: 'ES11' } },
    );
    expect(out.billing).toEqual({ iban: 'ES11', address: 'C/ Mayor 1' });
  });

  it('no toca otros campos al modificar billing', () => {
    const out = mergeTenantSettings(
      { billing: { iban: 'ES00' }, onboardingDoneAt: '2026-05-22T10:00:00Z' },
      { billing: { iban: 'ES11' } },
    );
    expect(out.onboardingDoneAt).toBe('2026-05-22T10:00:00Z');
  });
});

describe('mergeTenantSettings — taxOverrides.model130', () => {
  it('crea estructura nueva si no había overrides', () => {
    const out = mergeTenantSettings({}, { taxOverrides: { model130: { '2026': { '1': 250 } } } });
    expect(out.taxOverrides).toEqual({ model130: { '2026': { '1': 250 } } });
  });

  it('merge profundo: añadir Q2 conserva el Q1 previo', () => {
    const out = mergeTenantSettings(
      { taxOverrides: { model130: { '2026': { '1': 250 } } } },
      { taxOverrides: { model130: { '2026': { '2': 300 } } } },
    );
    expect(out.taxOverrides).toEqual({
      model130: { '2026': { '1': 250, '2': 300 } },
    });
  });

  it('un override de un trimestre concreto sobreescribe al anterior', () => {
    const out = mergeTenantSettings(
      { taxOverrides: { model130: { '2026': { '1': 250 } } } },
      { taxOverrides: { model130: { '2026': { '1': 999 } } } },
    );
    expect(out.taxOverrides).toEqual({ model130: { '2026': { '1': 999 } } });
  });

  it('soporta múltiples años en la misma operación', () => {
    const out = mergeTenantSettings(
      { taxOverrides: { model130: { '2026': { '1': 250 } } } },
      { taxOverrides: { model130: { '2027': { '1': 400 } } } },
    );
    expect(out.taxOverrides).toEqual({
      model130: {
        '2026': { '1': 250 },
        '2027': { '1': 400 },
      },
    });
  });
});

describe('mergeTenantSettings — onboardingDoneAt', () => {
  it('persiste timestamp como string ISO', () => {
    const out = mergeTenantSettings({}, { onboardingDoneAt: '2026-05-22T12:00:00Z' });
    expect(out.onboardingDoneAt).toBe('2026-05-22T12:00:00Z');
  });

  it('null lo elimina (reset/debug)', () => {
    const out = mergeTenantSettings(
      { onboardingDoneAt: '2026-05-22T12:00:00Z' },
      { onboardingDoneAt: null },
    );
    expect(out).not.toHaveProperty('onboardingDoneAt');
  });

  it('no toca billing ni taxOverrides al actualizar onboarding', () => {
    const out = mergeTenantSettings(
      {
        billing: { iban: 'ES00' },
        taxOverrides: { model130: { '2026': { '1': 250 } } },
      },
      { onboardingDoneAt: '2026-05-22T12:00:00Z' },
    );
    expect(out.billing).toEqual({ iban: 'ES00' });
    expect(out.taxOverrides).toEqual({ model130: { '2026': { '1': 250 } } });
    expect(out.onboardingDoneAt).toBe('2026-05-22T12:00:00Z');
  });
});

describe('mergeTenantSettings — preservación de claves desconocidas', () => {
  it('conserva campos que ya existían y no se mencionan en updates', () => {
    const out = mergeTenantSettings(
      {
        billing: { iban: 'ES00' },
        featureFlags: { betaTutor: true },
        legacyKey: 'preserved',
      },
      { onboardingDoneAt: '2026-05-22T12:00:00Z' },
    );
    expect(out.featureFlags).toEqual({ betaTutor: true });
    expect(out.legacyKey).toBe('preserved');
    expect(out.billing).toEqual({ iban: 'ES00' });
  });

  it('parte de settings null sin crashear', () => {
    const out = mergeTenantSettings(null, { onboardingDoneAt: '2026-05-22T12:00:00Z' });
    expect(out).toEqual({ onboardingDoneAt: '2026-05-22T12:00:00Z' });
  });
});
