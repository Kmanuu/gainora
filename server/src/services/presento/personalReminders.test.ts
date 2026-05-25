import { describe, it, expect } from 'vitest';
import {
  buildPersonalReminders,
  type PersonalRemindersInput,
  type UserProfile,
} from './personalReminders';

function profile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    regime: 'GENERAL_PROFESIONAL',
    hasWithholdings: false,
    paysRentWithRetention: false,
    hasIntracom: false,
    hasForeignAssets: false,
    isCommunityMember: false,
    ...overrides,
  };
}

function input(
  profileOverrides: Partial<UserProfile> = {},
  today = new Date('2026-03-15'),
): PersonalRemindersInput {
  return {
    profile: profile(profileOverrides),
    year: 2026,
    today,
  };
}

describe('buildPersonalReminders', () => {
  it('profesional general → 303 + 130 + 100', () => {
    const r = buildPersonalReminders(input());
    const kinds = r.map((x) => x.kind);
    expect(kinds).toContain('modelo-303');
    expect(kinds).toContain('modelo-130');
  });

  it('recargo equivalencia NO tiene 303', () => {
    const r = buildPersonalReminders(input({ regime: 'RECARGO_EQUIVALENCIA' }));
    expect(r.find((x) => x.kind === 'modelo-303')).toBeUndefined();
  });

  it('recargo equivalencia NO tiene 130 (no profesional)', () => {
    const r = buildPersonalReminders(input({ regime: 'RECARGO_EQUIVALENCIA' }));
    expect(r.find((x) => x.kind === 'modelo-130')).toBeUndefined();
  });

  it('IGIC Canarias tiene 420 en vez de 303', () => {
    const r = buildPersonalReminders(input({ regime: 'IGIC_CANARIAS' }));
    expect(r.find((x) => x.kind === 'modelo-303')).toBeUndefined();
    expect(r.find((x) => x.kind === 'modelo-420-igic')).toBeTruthy();
  });

  it('con withholdings añade 111', () => {
    const r = buildPersonalReminders(input({ hasWithholdings: true }));
    expect(r.find((x) => x.kind === 'modelo-111')).toBeTruthy();
  });

  it('paysRent añade 115', () => {
    const r = buildPersonalReminders(input({ paysRentWithRetention: true }));
    expect(r.find((x) => x.kind === 'modelo-115')).toBeTruthy();
  });

  it('hasIntracom añade 349', () => {
    const r = buildPersonalReminders(input({ hasIntracom: true }));
    expect(r.find((x) => x.kind === 'modelo-349')).toBeTruthy();
  });

  it('hasForeignAssets añade 720 cerca de la fecha', () => {
    const r = buildPersonalReminders(input({ hasForeignAssets: true }, new Date('2027-01-15')));
    expect(r.find((x) => x.kind === 'modelo-720')).toBeTruthy();
  });

  it('CB/SC añade 184', () => {
    const r = buildPersonalReminders(input({ regime: 'CB_SC' }, new Date('2027-01-15')));
    expect(r.find((x) => x.kind === 'modelo-184')).toBeTruthy();
  });

  it('aviso retención 7% si yearsAsFreelance ∈ [2,3]', () => {
    const r = buildPersonalReminders(input({ freelanceStartYear: 2024 }));
    expect(r.find((x) => x.kind === 'retencion-7-vs-15')).toBeTruthy();
  });

  it('aviso retención 7% NO dispara si lleva 5 años', () => {
    const r = buildPersonalReminders(input({ freelanceStartYear: 2020 }));
    expect(r.find((x) => x.kind === 'retencion-7-vs-15')).toBeUndefined();
  });

  it('severidad urgent si quedan <=7 días', () => {
    const r = buildPersonalReminders(input({}, new Date('2026-04-15')));
    const m303 = r.find((x) => x.kind === 'modelo-303');
    expect(m303?.severity).toBe('urgent');
  });

  it('severidad warning si quedan <=30 días', () => {
    const r = buildPersonalReminders(input({}, new Date('2026-04-01')));
    const m303 = r.find((x) => x.kind === 'modelo-303');
    expect(m303?.severity).toBe('warning');
  });

  it('severidad info si quedan >30 días', () => {
    const r = buildPersonalReminders(input({}, new Date('2026-01-01')));
    const m303 = r.find((x) => x.kind === 'modelo-303');
    expect(m303?.severity).toBe('info');
  });

  it('mensajes son PERSONALIZADOS (no "presenta tu 303" genérico)', () => {
    const r = buildPersonalReminders(input());
    const m303 = r.find((x) => x.kind === 'modelo-303');
    expect(m303?.personalizedMessage.toLowerCase()).toContain('días');
  });

  it('IGIC mensaje recuerda que NO se hace el 303', () => {
    const r = buildPersonalReminders(input({ regime: 'IGIC_CANARIAS' }));
    const igic = r.find((x) => x.kind === 'modelo-420-igic');
    expect(igic?.personalizedMessage.toLowerCase()).toContain('no se hace el 303');
  });

  it('ordenado por daysRemaining ascendente', () => {
    const r = buildPersonalReminders(input());
    for (let i = 0; i < r.length - 1; i++) {
      expect(r[i]!.daysRemaining).toBeLessThanOrEqual(r[i + 1]!.daysRemaining);
    }
  });

  it('cada reminder cita norma', () => {
    const r = buildPersonalReminders(input());
    for (const rem of r) {
      expect(rem.reference.length).toBeGreaterThan(3);
    }
  });

  it('módulos NO tiene 303 ni 130', () => {
    const r = buildPersonalReminders(input({ regime: 'MODULOS' }));
    expect(r.find((x) => x.kind === 'modelo-303')).toBeUndefined();
    expect(r.find((x) => x.kind === 'modelo-130')).toBeUndefined();
  });
});
