import { describe, it, expect } from 'vitest';
import { summarizeTimeEntries, type TimeEntry } from './timeTrackingSummary.js';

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
  {
    id: '3',
    date: '2026-05-21',
    clientId: 'c1',
    clientName: 'Acme',
    projectId: 'p1',
    projectName: 'Web',
    taskType: 'admin',
    minutes: 30,
    hourlyRate: 50,
    billable: false,
  },
  {
    id: '4',
    date: '2026-05-22',
    clientId: 'c2',
    clientName: 'Tech',
    projectId: 'p2',
    projectName: 'App',
    taskType: 'dev',
    minutes: 180,
    hourlyRate: 80,
    billable: true,
  },
  {
    id: '5',
    date: '2026-05-23',
    clientId: 'c2',
    clientName: 'Tech',
    projectId: 'p2',
    projectName: 'App',
    taskType: 'reunión',
    minutes: 60,
    hourlyRate: 80,
    billable: true,
  },
];

describe('summarizeTimeEntries', () => {
  it('totales correctos', () => {
    const r = summarizeTimeEntries(entries);
    // 240+60+30+180+60 = 570 minutos = 9.5h
    expect(r.totalHours).toBe(9.5);
    // billable: 240+60+180+60 = 540 min = 9h × ratios variables
    // 4h*50 + 1h*50 + 3h*80 + 1h*80 = 200+50+240+80 = 570
    expect(r.totalAmount).toBe(570);
  });

  it('billablePercent', () => {
    const r = summarizeTimeEntries(entries);
    // 540 / 570 = 94.7%
    expect(r.billablePercent).toBeCloseTo(94.7, 1);
  });

  it('agrupa por cliente y ordena por horas', () => {
    const r = summarizeTimeEntries(entries);
    expect(r.byClient).toHaveLength(2);
    expect(r.byClient[0]!.clientId).toBe('c1'); // 5.5h
    expect(r.byClient[1]!.clientId).toBe('c2'); // 4h
  });

  it('client suma billable y non-billable', () => {
    const r = summarizeTimeEntries(entries);
    const c1 = r.byClient.find((c) => c.clientId === 'c1')!;
    expect(c1.billableHours).toBe(5); // 4 + 1
    expect(c1.nonBillableHours).toBe(0.5);
  });

  it('proyectos con activeDays', () => {
    const r = summarizeTimeEntries(entries);
    const p1 = r.byProject.find((p) => p.projectId === 'p1')!;
    expect(p1.activeDays).toBe(2); // 20 y 21
  });

  it('hoursShare por proyecto', () => {
    const r = summarizeTimeEntries(entries);
    const p1 = r.byProject.find((p) => p.projectId === 'p1')!;
    // 5.5 / 9.5 ≈ 57.9%
    expect(p1.hoursShare).toBeCloseTo(57.9, 1);
  });

  it('byTaskType refleja tipos', () => {
    const r = summarizeTimeEntries(entries);
    const types = r.byTaskType.map((t) => t.taskType);
    expect(types).toContain('dev');
    expect(types).toContain('reunión');
    expect(types).toContain('admin');
  });

  it('filtra por rango from-to', () => {
    const r = summarizeTimeEntries(entries, { from: '2026-05-22', to: '2026-05-31' });
    expect(r.totalHours).toBe(4); // sólo c2
  });

  it('lista vacía → 0s', () => {
    const r = summarizeTimeEntries([]);
    expect(r.totalHours).toBe(0);
    expect(r.totalAmount).toBe(0);
    expect(r.byClient).toEqual([]);
  });

  it('averageRate = total / horas billables', () => {
    const r = summarizeTimeEntries(entries);
    // 570 / 9 = 63.33
    expect(r.averageRate).toBeCloseTo(63.33, 1);
  });
});
