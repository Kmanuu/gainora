import { describe, it, expect } from 'vitest';
import { buildQualityBadge, isBadgeEligible } from './qualityBadge';

describe('buildQualityBadge', () => {
  it('genera SVG con marca Gainora', () => {
    const b = buildQualityBadge({ tenantSlug: 'manuel', period: '2026-Q1' });
    expect(b.svg).toContain('Gainora');
    expect(b.svg).toContain('VERIFICADO');
    expect(b.svg).toContain('2026-Q1');
  });

  it('verifyUrl bien construida', () => {
    const b = buildQualityBadge({ tenantSlug: 'manuel-laguna', period: '2026-Q1' });
    expect(b.verifyUrl).toBe('https://verifica.gainora.app/badge/manuel-laguna/2026-Q1');
  });

  it('codifica caracteres especiales en URL', () => {
    const b = buildQualityBadge({ tenantSlug: 'manuel & co', period: '2026/Q1' });
    expect(b.verifyUrl).toContain('manuel%20%26%20co');
    expect(b.verifyUrl).toContain('2026%2FQ1');
  });

  it('altText accesible incluye periodo y score', () => {
    const b = buildQualityBadge({
      tenantSlug: 'x',
      period: '2026',
      reliabilityScore: 95,
    });
    expect(b.altText).toContain('2026');
    expect(b.altText).toContain('95/100');
  });

  it('emailSignatureHtml es un <a> con <img> data-uri', () => {
    const b = buildQualityBadge({ tenantSlug: 'x', period: '2026-Q1' });
    expect(b.emailSignatureHtml).toContain('<a href=');
    expect(b.emailSignatureHtml).toContain('data:image/svg+xml;base64,');
  });

  it('default reliabilityScore = 99', () => {
    const b = buildQualityBadge({ tenantSlug: 'x', period: '2026' });
    expect(b.svg).toContain('score 99/100');
  });

  it('hasVerifactu=true muestra check', () => {
    const b = buildQualityBadge({
      tenantSlug: 'x',
      period: '2026',
      hasVerifactu: true,
    });
    expect(b.svg).toContain('✓');
  });

  it('hasVerifactu=false muestra círculo vacío', () => {
    const b = buildQualityBadge({
      tenantSlug: 'x',
      period: '2026',
      hasVerifactu: false,
    });
    expect(b.svg).toContain('○');
  });

  it('tema dark cambia fondo', () => {
    const light = buildQualityBadge({ tenantSlug: 'x', period: '2026', theme: 'light' });
    const dark = buildQualityBadge({ tenantSlug: 'x', period: '2026', theme: 'dark' });
    expect(light.svg).toContain('#ffffff');
    expect(dark.svg).toContain('#0f1729');
  });
});

describe('isBadgeEligible', () => {
  it('elegible si score >= 75, >=1 trimestre presentado, sin incidencias', () => {
    expect(
      isBadgeEligible({
        quartersPresentedWithGainora: 1,
        reliabilityScore: 80,
        hasOpenSeriousIssues: false,
      }).eligible,
    ).toBe(true);
  });

  it('NO elegible si 0 trimestres presentados', () => {
    const r = isBadgeEligible({
      quartersPresentedWithGainora: 0,
      reliabilityScore: 99,
      hasOpenSeriousIssues: false,
    });
    expect(r.eligible).toBe(false);
    expect(r.reason).toContain('Presenta');
  });

  it('NO elegible si score < 75', () => {
    const r = isBadgeEligible({
      quartersPresentedWithGainora: 4,
      reliabilityScore: 60,
      hasOpenSeriousIssues: false,
    });
    expect(r.eligible).toBe(false);
    expect(r.reason).toContain('60');
  });

  it('NO elegible si tiene incidencia grave abierta', () => {
    const r = isBadgeEligible({
      quartersPresentedWithGainora: 4,
      reliabilityScore: 99,
      hasOpenSeriousIssues: true,
    });
    expect(r.eligible).toBe(false);
    expect(r.reason).toContain('incidencia');
  });

  it('incidencia grave prima sobre todo', () => {
    const r = isBadgeEligible({
      quartersPresentedWithGainora: 100,
      reliabilityScore: 100,
      hasOpenSeriousIssues: true,
    });
    expect(r.eligible).toBe(false);
  });
});
