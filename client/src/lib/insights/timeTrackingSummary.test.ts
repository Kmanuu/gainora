import { describe, it, expect } from 'vitest';
import { summarizeTimeEntries, type TimeEntry } from './timeTrackingSummary';

const entries: TimeEntry[] = [
  {
    id: '1',
    date: '2026-05-20',
    clientId: 'c1',
    clientName: 'Acme',
    projectId: 'p1',
    projectName: 'Web',
    taskType: 'dev',
    minutes: 240,
    hourlyRate: 50,
    billable: true,
  },
  {
    id: '2',
    date: '2026-05-21',
    clientId: 'c1',
    clientName: 'Acme',
    projectId: 'p1',
    projectName: 'Web',
    taskType: 'reunión',
    minutes: 60,
    hourlyRate: 50,
    billable: true,
  },
];

describe('summarizeTimeEntries (client copy)', () => {
  it('total y amount correctos', () => {
    const r = summarizeTimeEntries(entries);
    expect(r.totalHours).toBe(5);
    expect(r.totalAmount).toBe(250);
  });
  it('agrupación cliente', () => {
    const r = summarizeTimeEntries(entries);
    expect(r.byClient).toHaveLength(1);
    expect(r.byClient[0]!.totalHours).toBe(5);
  });
});
