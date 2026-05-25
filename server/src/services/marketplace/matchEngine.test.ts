import { describe, it, expect } from 'vitest';
import {
  matchProfessionals,
  computeMarketplaceFee,
  type MarketplaceProfile,
  type MarketplaceSearchQuery,
} from './matchEngine';

function profile(overrides: Partial<MarketplaceProfile> = {}): MarketplaceProfile {
  return {
    tenantId: 't1',
    displayName: 'Diseñador X',
    category: 'diseñador-grafico',
    hourlyRate: 35,
    city: 'Madrid',
    region: 'madrid',
    availableNow: true,
    shortBio: 'Diseño branding y identidad visual',
    reviewCount: 12,
    averageRating: 4.5,
    completionRate: 96,
    averageResponseHours: 2,
    hasVerifactu: true,
    ...overrides,
  };
}

describe('matchProfessionals', () => {
  it('filtra por categoría', () => {
    const r = matchProfessionals({ category: 'diseñador-grafico', requireAvailable: false }, [
      profile(),
      profile({ tenantId: 't2', category: 'copywriter' }),
    ]);
    expect(r).toHaveLength(1);
    expect(r[0]!.profile.tenantId).toBe('t1');
  });

  it('requireAvailable filtra no disponibles', () => {
    const r = matchProfessionals({ category: 'diseñador-grafico', requireAvailable: true }, [
      profile({ availableNow: true }),
      profile({ tenantId: 't2', availableNow: false }),
    ]);
    expect(r).toHaveLength(1);
  });

  it('minRating descarta bajo rating', () => {
    const r = matchProfessionals(
      { category: 'diseñador-grafico', requireAvailable: false, minRating: 4 },
      [profile({ averageRating: 3.5 })],
    );
    expect(r).toHaveLength(0);
  });

  it('maxHourlyRate descarta caros', () => {
    const r = matchProfessionals(
      { category: 'diseñador-grafico', requireAvailable: false, maxHourlyRate: 30 },
      [profile({ hourlyRate: 50 })],
    );
    expect(r).toHaveLength(0);
  });

  it('preferredRegion sube score si coincide', () => {
    const r = matchProfessionals(
      { category: 'diseñador-grafico', requireAvailable: false, preferredRegion: 'madrid' },
      [profile({ region: 'madrid' }), profile({ tenantId: 't2', region: 'andalucia' })],
    );
    expect(r[0]!.profile.region).toBe('madrid');
  });

  it('rating excelente >=4.5 da bonus', () => {
    const r = matchProfessionals({ category: 'diseñador-grafico', requireAvailable: false }, [
      profile({ averageRating: 4.8 }),
    ]);
    expect(r[0]!.reasons.some((x) => x.includes('Rating excelente'))).toBe(true);
  });

  it('profesional nuevo recibe oportunidad', () => {
    const r = matchProfessionals({ category: 'diseñador-grafico', requireAvailable: false }, [
      profile({ averageRating: 0, reviewCount: 0 }),
    ]);
    expect(r[0]!.reasons.some((x) => x.includes('nuevo'))).toBe(true);
  });

  it('searchText matchea bio', () => {
    const r = matchProfessionals(
      { category: 'diseñador-grafico', requireAvailable: false, searchText: 'branding logo' },
      [profile({ shortBio: 'Especialista en branding e identidad visual' })],
    );
    expect(r[0]!.reasons.some((x) => x.toLowerCase().includes('branding'))).toBe(true);
  });

  it('Verifactu da bonus', () => {
    const r = matchProfessionals({ category: 'diseñador-grafico', requireAvailable: false }, [
      profile({ hasVerifactu: true }),
    ]);
    expect(r[0]!.reasons.some((x) => x.includes('Verifactu'))).toBe(true);
  });

  it('responde rápido (<4h) da bonus', () => {
    const r = matchProfessionals({ category: 'diseñador-grafico', requireAvailable: false }, [
      profile({ averageResponseHours: 2 }),
    ]);
    expect(r[0]!.reasons.some((x) => x.includes('rápido'))).toBe(true);
  });

  it('ordena por matchScore descendente', () => {
    const r = matchProfessionals({ category: 'diseñador-grafico', requireAvailable: false }, [
      profile({ tenantId: 'low', averageRating: 3.5, hasVerifactu: false }),
      profile({ tenantId: 'high', averageRating: 4.9, hasVerifactu: true }),
    ]);
    expect(r[0]!.profile.tenantId).toBe('high');
  });
});

describe('computeMarketplaceFee', () => {
  it('5% del primer contrato', () => {
    const r = computeMarketplaceFee({ netAmount: 1000, isFirstContract: true });
    expect(r.feeAmount).toBe(50);
    expect(r.feeRate).toBe(0.05);
  });

  it('NO fee si NO es primer contrato', () => {
    const r = computeMarketplaceFee({ netAmount: 1000, isFirstContract: false });
    expect(r.feeAmount).toBe(0);
  });

  it('redondea 2 decimales', () => {
    const r = computeMarketplaceFee({ netAmount: 123.45, isFirstContract: true });
    expect(r.feeAmount).toBe(6.17);
  });
});
