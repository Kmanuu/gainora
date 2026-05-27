import { describe, it, expect } from 'vitest';
import { buildContextualStarters } from './contextualStarters.js';

describe('buildContextualStarters', () => {
  it('returns 4 starters when no context', () => {
    const result = buildContextualStarters({});
    expect(result).toHaveLength(4);
  });

  it('prioritises overdue payments', () => {
    const result = buildContextualStarters({ overduePaymentsCount: 3 });
    expect(result[0].urgent).toBe(true);
    expect(result[0].text).toMatch(/cobro/);
    expect(result[0].category).toBe('cashflow');
  });

  it('mentions count in overdue text for plural', () => {
    const result = buildContextualStarters({ overduePaymentsCount: 5 });
    expect(result[0].text).toMatch(/5/);
  });

  it('uses singular text for 1 overdue', () => {
    const result = buildContextualStarters({ overduePaymentsCount: 1 });
    expect(result[0].text).toMatch(/1 cobro/);
  });

  it('surfaces imminent fiscal deadline (≤10 days)', () => {
    const result = buildContextualStarters({
      fiscalCalendarUpcoming: ['Modelo 303 — plazo en 5 día(s) (20/04/2026)'],
    });
    const fiscal = result.find((s) => s.category === 'fiscal');
    expect(fiscal).toBeDefined();
    expect(fiscal!.urgent).toBe(true);
    expect(fiscal!.text).toMatch(/303/);
    expect(fiscal!.text).toMatch(/5 días/);
  });

  it('surfaces non-urgent deadline (11-20 days)', () => {
    const result = buildContextualStarters({
      fiscalCalendarUpcoming: ['Modelo 130 — plazo en 15 día(s) (20/07/2026)'],
    });
    const fiscal = result.find((s) => s.text.includes('130'));
    expect(fiscal).toBeDefined();
    expect(fiscal!.urgent).toBe(false);
  });

  it('ignores deadline > 20 days in urgent section', () => {
    const result = buildContextualStarters({
      fiscalCalendarUpcoming: ['Modelo 303 — plazo en 25 día(s) (20/10/2026)'],
    });
    // May still appear but should not be urgent
    const urgent = result.filter((s) => s.urgent);
    expect(urgent).toHaveLength(0);
  });

  it('flags accumulated drafts (≥3)', () => {
    const result = buildContextualStarters({ draftInvoicesCount: 4 });
    const inv = result.find((s) => s.category === 'invoices');
    expect(inv).toBeDefined();
    expect(inv!.text).toMatch(/4/);
  });

  it('marks drafts urgent when ≥5', () => {
    const result = buildContextualStarters({ draftInvoicesCount: 7 });
    const inv = result.find((s) => s.category === 'invoices');
    expect(inv!.urgent).toBe(true);
  });

  it('mentions IRPF 7% starter for new autónomos', () => {
    const result = buildContextualStarters({ irpfRate: 7 });
    expect(result.some((s) => s.text.includes('7%'))).toBe(true);
  });

  it('mentions Modelo 347 when many clients', () => {
    const result = buildContextualStarters({ activeClients: 15 });
    expect(result.some((s) => s.text.includes('347'))).toBe(true);
  });

  it('never returns more than 4 starters', () => {
    const result = buildContextualStarters({
      overduePaymentsCount: 2,
      draftInvoicesCount: 8,
      fiscalCalendarUpcoming: ['Modelo 303 — plazo en 3 día(s) (20/04/2026)'],
      activeClients: 20,
      irpfRate: 7,
      pendingPaymentsAmount: 5000,
    });
    expect(result.length).toBeLessThanOrEqual(4);
  });

  it('returns defaults on empty context', () => {
    const result = buildContextualStarters({});
    expect(result.every((s) => typeof s.text === 'string' && s.text.length > 5)).toBe(true);
  });

  it('all starters have required fields', () => {
    const result = buildContextualStarters({ overduePaymentsCount: 1 });
    for (const s of result) {
      expect(s).toHaveProperty('text');
      expect(s).toHaveProperty('category');
      expect(s).toHaveProperty('urgent');
    }
  });
});
