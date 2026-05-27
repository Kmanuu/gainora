import { describe, it, expect } from 'vitest';
import { analyzeAttribution, type AttributedInvoice } from './revenueAttribution.js';

const sampleInvoices: AttributedInvoice[] = [
  { invoiceId: '1', clientId: 'c1', source: 'WEB', amount: 1000, date: '2026-01-15' },
  { invoiceId: '2', clientId: 'c1', source: 'WEB', amount: 500, date: '2026-02-15' },
  { invoiceId: '3', clientId: 'c2', source: 'LINKEDIN', amount: 2000, date: '2026-03-01' },
  { invoiceId: '4', clientId: 'c3', source: 'WORD_OF_MOUTH', amount: 800, date: '2026-04-01' },
  { invoiceId: '5', clientId: 'c4', source: 'GOOGLE_ADS', amount: 1500, date: '2026-05-01' },
];

describe('analyzeAttribution', () => {
  it('agrupa por fuente correctamente', () => {
    const r = analyzeAttribution({ invoices: sampleInvoices });
    const web = r.breakdown.find((b) => b.source === 'WEB');
    expect(web?.revenue).toBe(1500);
    expect(web?.uniqueClients).toBe(1);
  });

  it('total revenue suma todas', () => {
    const r = analyzeAttribution({ invoices: sampleInvoices });
    expect(r.totalRevenue).toBe(5800);
  });

  it('ROI con costes', () => {
    const r = analyzeAttribution({
      invoices: sampleInvoices,
      costs: { GOOGLE_ADS: 500, LINKEDIN: 200 },
    });
    const ads = r.breakdown.find((b) => b.source === 'GOOGLE_ADS');
    expect(ads?.roi).toBe(3); // 1500 / 500
    const li = r.breakdown.find((b) => b.source === 'LINKEDIN');
    expect(li?.roi).toBe(10); // 2000 / 200
  });

  it('ROI infinity si coste 0', () => {
    const r = analyzeAttribution({ invoices: sampleInvoices });
    const wom = r.breakdown.find((b) => b.source === 'WORD_OF_MOUTH');
    expect(wom?.roi).toBe(Infinity);
  });

  it('topRevenueSource correcto', () => {
    const r = analyzeAttribution({ invoices: sampleInvoices });
    expect(r.topRevenueSource).toBe('LINKEDIN');
  });

  it('bestRoiSource sólo entre las con coste', () => {
    const r = analyzeAttribution({
      invoices: sampleInvoices,
      costs: { GOOGLE_ADS: 500, LINKEDIN: 200, WEB: 100 },
    });
    // WEB 1500 / 100 = 15, LINKEDIN 2000 / 200 = 10, ADS 1500 / 500 = 3 → WEB
    expect(r.bestRoiSource).toBe('WEB');
  });

  it('breakdown ordenado por revenue desc', () => {
    const r = analyzeAttribution({ invoices: sampleInvoices });
    for (let i = 1; i < r.breakdown.length; i++) {
      expect(r.breakdown[i - 1]!.revenue).toBeGreaterThanOrEqual(r.breakdown[i]!.revenue);
    }
  });

  it('rango from/to filtra', () => {
    const r = analyzeAttribution({
      invoices: sampleInvoices,
      from: '2026-03-01',
      to: '2026-12-31',
    });
    expect(r.totalRevenue).toBe(4300); // sólo Q2-Q3
  });

  it('topSources devuelve top 3', () => {
    const r = analyzeAttribution({ invoices: sampleInvoices });
    expect(r.topSources).toHaveLength(3);
  });

  it('costs sin revenue genera entrada con revenue=0', () => {
    const r = analyzeAttribution({
      invoices: [],
      costs: { INSTAGRAM: 200 },
    });
    expect(r.breakdown).toHaveLength(1);
    expect(r.breakdown[0]!.revenue).toBe(0);
    expect(r.breakdown[0]!.cost).toBe(200);
  });

  it('clientes únicos correctamente contados', () => {
    const r = analyzeAttribution({ invoices: sampleInvoices });
    const web = r.breakdown.find((b) => b.source === 'WEB');
    expect(web?.uniqueClients).toBe(1); // c1 dos veces, pero único
  });
});
