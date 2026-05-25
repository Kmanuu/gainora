import { describe, it, expect } from 'vitest';
import { matchSubvenciones, type SubvencionBOE, type UserBusinessProfile } from './boeSubvenciones';

const KIT_DIGITAL: SubvencionBOE = {
  id: 'kit-digital-2026',
  title: 'Kit Digital — Programa 2026',
  organismo: 'Red.es',
  publishedAt: '2026-01-15',
  deadlineAt: '2026-11-30',
  maxAmount: 12000,
  targetSectors: [], // todos
  eligibleRegions: [], // toda España
  eligibleSize: ['autonomo', 'pyme'],
  boeUrl: 'https://boe.es/kit-digital',
  shortDescription: 'Ayuda para digitalización de pequeños autónomos',
};

const ICEX_EXPORT: SubvencionBOE = {
  id: 'icex-export-2026',
  title: 'ICEX Next 2026 — internacionalización',
  organismo: 'ICEX',
  publishedAt: '2026-02-01',
  deadlineAt: '2026-06-30',
  maxAmount: 15000,
  targetSectors: ['62', '63'], // tecnología
  eligibleRegions: [],
  eligibleSize: ['pyme'],
  boeUrl: 'https://boe.es/icex',
  shortDescription: 'Para empresas que exporten',
};

const ANDALUCIA_LOCAL: SubvencionBOE = {
  id: 'andalucia-local-2026',
  title: 'Ayuda comercio local Andalucía',
  organismo: 'Junta Andalucía',
  publishedAt: '2026-03-01',
  deadlineAt: '2026-09-30',
  maxAmount: 3500,
  targetSectors: ['47'], // comercio
  eligibleRegions: ['andalucia'],
  eligibleSize: ['autonomo'],
  boeUrl: 'https://boe.es/andalucia',
  shortDescription: 'Ayuda comercio andaluz',
};

function profile(overrides: Partial<UserBusinessProfile> = {}): UserBusinessProfile {
  return {
    cnaeCode: '6201',
    region: 'madrid',
    yearsAsFreelance: 3,
    previousYearRevenue: 50000,
    hasEmployees: false,
    ...overrides,
  };
}

describe('matchSubvenciones — relevancia', () => {
  it('Kit Digital aplica a autónomo Madrid', () => {
    const r = matchSubvenciones({
      profile: profile(),
      subvenciones: [KIT_DIGITAL],
      today: new Date('2026-05-25'),
    });
    expect(r).toHaveLength(1);
    expect(r[0]!.matchScore).toBeGreaterThanOrEqual(60);
  });

  it('subvención Andalucía NO aplica a madrileño', () => {
    const r = matchSubvenciones({
      profile: profile({ region: 'madrid' }),
      subvenciones: [ANDALUCIA_LOCAL],
      today: new Date('2026-05-25'),
    });
    expect(r).toHaveLength(0);
  });

  it('subvención Andalucía SÍ aplica a andaluz', () => {
    const r = matchSubvenciones({
      profile: profile({ region: 'andalucia', cnaeCode: '4711' }),
      subvenciones: [ANDALUCIA_LOCAL],
      today: new Date('2026-05-25'),
    });
    expect(r).toHaveLength(1);
  });

  it('ICEX exige pyme, NO autónomo solo', () => {
    const r = matchSubvenciones({
      profile: profile({ hasEmployees: false }),
      subvenciones: [ICEX_EXPORT],
      today: new Date('2026-05-25'),
    });
    expect(r).toHaveLength(0);
  });

  it('ICEX SÍ aplica a pyme con empleados', () => {
    const r = matchSubvenciones({
      profile: profile({
        hasEmployees: true,
        previousYearRevenue: 500000,
        cnaeCode: '6201',
      }),
      subvenciones: [ICEX_EXPORT],
      today: new Date('2026-05-25'),
    });
    expect(r).toHaveLength(1);
  });
});

describe('matchSubvenciones — score y reasons', () => {
  it('autónomo tecnología con sector CNAE 62 → matchScore alto en Kit Digital', () => {
    const r = matchSubvenciones({
      profile: profile({ cnaeCode: '6201' }),
      subvenciones: [KIT_DIGITAL],
      today: new Date('2026-05-25'),
    });
    expect(r[0]!.matchScore).toBeGreaterThan(60);
    expect(r[0]!.reasons.some((x) => x.toLowerCase().includes('elegible'))).toBe(true);
  });

  it('reasons cita CNAE cuando aplica', () => {
    const r = matchSubvenciones({
      profile: profile({ hasEmployees: true, previousYearRevenue: 500000, cnaeCode: '6201' }),
      subvenciones: [ICEX_EXPORT],
      today: new Date('2026-05-25'),
    });
    expect(r[0]!.reasons.some((x) => x.includes('6201'))).toBe(true);
  });
});

describe('matchSubvenciones — fechas', () => {
  it('descarta subvenciones vencidas', () => {
    const expired: SubvencionBOE = {
      ...KIT_DIGITAL,
      deadlineAt: '2026-01-01',
    };
    const r = matchSubvenciones({
      profile: profile(),
      subvenciones: [expired],
      today: new Date('2026-05-25'),
    });
    expect(r).toHaveLength(0);
  });

  it('isUrgent true si deadline <=14 días', () => {
    const soon: SubvencionBOE = {
      ...KIT_DIGITAL,
      deadlineAt: '2026-06-05',
    };
    const r = matchSubvenciones({
      profile: profile(),
      subvenciones: [soon],
      today: new Date('2026-05-25'),
    });
    expect(r[0]!.isUrgent).toBe(true);
  });

  it('isUrgent false si deadline >14 días', () => {
    const r = matchSubvenciones({
      profile: profile(),
      subvenciones: [KIT_DIGITAL],
      today: new Date('2026-05-25'),
    });
    expect(r[0]!.isUrgent).toBe(false);
  });

  it('ordena urgentes primero', () => {
    const soon: SubvencionBOE = { ...KIT_DIGITAL, id: 'soon', deadlineAt: '2026-06-05' };
    const far: SubvencionBOE = { ...KIT_DIGITAL, id: 'far', deadlineAt: '2026-11-30' };
    const r = matchSubvenciones({
      profile: profile(),
      subvenciones: [far, soon],
      today: new Date('2026-05-25'),
    });
    expect(r[0]!.subvencion.id).toBe('soon');
  });

  it('daysToDeadline correcto', () => {
    const r = matchSubvenciones({
      profile: profile(),
      subvenciones: [KIT_DIGITAL],
      today: new Date('2026-11-01'),
    });
    expect(r[0]!.daysToDeadline).toBe(29);
  });
});
