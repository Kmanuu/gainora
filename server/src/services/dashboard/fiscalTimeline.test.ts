import { describe, it, expect } from 'vitest';
import {
  buildFiscalTimeline,
  type FiscalProfile,
  type FiscalTimelineInput,
} from './fiscalTimeline';

function profile(overrides: Partial<FiscalProfile> = {}): FiscalProfile {
  return {
    year: 2026,
    taxRegime: 'NATIONAL',
    hasWithholdings: false,
    hasRentalExpenses: false,
    hasIntraCommunity: false,
    hasForeignAssets: false,
    isCommunityEntity: false,
    ...overrides,
  };
}

function input(
  profileOverrides: Partial<FiscalProfile> = {},
  presented: FiscalTimelineInput['presented'] = [],
  today = new Date('2026-05-25'),
): FiscalTimelineInput {
  return {
    profile: profile(profileOverrides),
    presented,
    today,
  };
}

describe('buildFiscalTimeline', () => {
  it('perfil base genera 4×303 + 4×130 + 390 + 347 + 100 = 11 milestones', () => {
    const r = buildFiscalTimeline(input());
    expect(r.milestones.length).toBe(11);
  });

  it('con withholdings añade 4×111', () => {
    const r = buildFiscalTimeline(input({ hasWithholdings: true }));
    expect(r.milestones.filter((m) => m.kind === 'modelo-111').length).toBe(4);
  });

  it('con rental añade 4×115', () => {
    const r = buildFiscalTimeline(input({ hasRentalExpenses: true }));
    expect(r.milestones.filter((m) => m.kind === 'modelo-115').length).toBe(4);
  });

  it('con intra añade 4×349', () => {
    const r = buildFiscalTimeline(input({ hasIntraCommunity: true }));
    expect(r.milestones.filter((m) => m.kind === 'modelo-349').length).toBe(4);
  });

  it('IGIC_CANARIAS NO incluye 303 ni 390', () => {
    const r = buildFiscalTimeline(input({ taxRegime: 'IGIC_CANARIAS' }));
    expect(r.milestones.filter((m) => m.kind === 'modelo-303').length).toBe(0);
    expect(r.milestones.filter((m) => m.kind === 'modelo-390').length).toBe(0);
  });

  it('con bienes extranjero añade 720', () => {
    const r = buildFiscalTimeline(input({ hasForeignAssets: true }));
    expect(r.milestones.find((m) => m.kind === 'modelo-720')).toBeTruthy();
  });

  it('CB/SC añade 184', () => {
    const r = buildFiscalTimeline(input({ isCommunityEntity: true }));
    expect(r.milestones.find((m) => m.kind === 'modelo-184')).toBeTruthy();
  });

  it('modelo presentado pasa a "presented"', () => {
    const r = buildFiscalTimeline(input({}, [{ kind: 'modelo-303', quarter: 1 }]));
    const m = r.milestones.find((m) => m.kind === 'modelo-303' && m.dueDate.includes('04-20'));
    expect(m?.status).toBe('presented');
  });

  it('modelo con dueDate dentro de 7 días → upcoming', () => {
    const r = buildFiscalTimeline(input({}, [], new Date('2026-07-15'))); // 7 días para Q2 303 (20 julio)
    const next = r.milestones.find((m) => m.kind === 'modelo-303' && m.dueDate.includes('07-20'));
    expect(next?.status).toBe('upcoming');
  });

  it('modelo con dueDate pasado y no presentado → overdue', () => {
    const r = buildFiscalTimeline(input({}, [], new Date('2026-05-25')));
    // Q1 303 vence 2026-04-20 → overdue
    const q1 = r.milestones.find((m) => m.kind === 'modelo-303' && m.dueDate === '2026-04-20');
    expect(q1?.status).toBe('overdue');
  });

  it('overdueCount correcto', () => {
    const r = buildFiscalTimeline(input({}, [], new Date('2026-05-25')));
    expect(r.overdueCount).toBeGreaterThanOrEqual(1);
  });

  it('nextUpcoming es el próximo a vencer', () => {
    const r = buildFiscalTimeline(
      input(
        {},
        [
          { kind: 'modelo-303', quarter: 1 },
          { kind: 'modelo-130', quarter: 1 },
        ],
        new Date('2026-05-25'),
      ),
    );
    expect(r.nextUpcoming).toBeTruthy();
    if (r.nextUpcoming) {
      expect(r.nextUpcoming.daysRemaining).toBeGreaterThan(0);
    }
  });

  it('milestones ordenados por dueDate', () => {
    const r = buildFiscalTimeline(input());
    for (let i = 0; i < r.milestones.length - 1; i++) {
      expect(r.milestones[i]!.dueDate <= r.milestones[i + 1]!.dueDate).toBe(true);
    }
  });

  it('humanMessage en castellano humano', () => {
    const r = buildFiscalTimeline(input());
    for (const m of r.milestones) {
      expect(m.humanMessage.length).toBeGreaterThan(5);
    }
  });

  it('atrasado tiene mensaje urgente', () => {
    const r = buildFiscalTimeline(input({}, [], new Date('2026-05-25')));
    const overdue = r.milestones.find((m) => m.status === 'overdue');
    expect(overdue?.humanMessage.toLowerCase()).toContain('atrasado');
  });
});
