import { describe, it, expect } from 'vitest';
import {
  computeDiff,
  compareVersions,
  buildTimeline,
  getCurrentVersion,
  type DocumentVersion,
} from './documentVersioning.js';

interface InvoiceDoc {
  number: string;
  amount: number;
  status: string;
  client?: { name: string; nif: string };
}

const v1: DocumentVersion<InvoiceDoc> = {
  versionId: 'v1',
  createdAt: '2026-05-01T10:00:00Z',
  authorId: 'u1',
  authorName: 'Manuel',
  snapshot: { number: '2026/001', amount: 1000, status: 'DRAFT' },
};

const v2: DocumentVersion<InvoiceDoc> = {
  versionId: 'v2',
  createdAt: '2026-05-02T10:00:00Z',
  authorId: 'u1',
  authorName: 'Manuel',
  snapshot: { number: '2026/001', amount: 1200, status: 'ISSUED' },
};

const v3: DocumentVersion<InvoiceDoc> = {
  versionId: 'v3',
  createdAt: '2026-05-03T10:00:00Z',
  authorId: 'u1',
  authorName: 'Manuel',
  snapshot: {
    number: '2026/001',
    amount: 1200,
    status: 'PAID',
    client: { name: 'Acme', nif: 'B11' },
  },
};

describe('computeDiff', () => {
  it('primera versión → cada campo es nuevo', () => {
    const diffs = computeDiff(undefined, v1);
    expect(diffs).toHaveLength(3);
    for (const d of diffs) expect(d.oldValue).toBeUndefined();
  });

  it('cambia amount y status', () => {
    const diffs = computeDiff(v1, v2);
    const fields = diffs.map((d) => d.field);
    expect(fields).toContain('amount');
    expect(fields).toContain('status');
    expect(fields).not.toContain('number');
  });

  it('diff anidado en objeto cliente', () => {
    const diffs = computeDiff(v2, v3);
    const fields = diffs.map((d) => d.field);
    expect(fields).toContain('status');
    expect(fields).toContain('client.name');
    expect(fields).toContain('client.nif');
  });
});

describe('compareVersions', () => {
  it('compara dos versiones por ID', () => {
    const diffs = compareVersions([v1, v2, v3], 'v1', 'v3');
    expect(diffs.length).toBeGreaterThan(0);
    expect(diffs.some((d) => d.field === 'amount')).toBe(true);
  });

  it('IDs inexistentes → vacío', () => {
    expect(compareVersions([v1], 'x', 'y')).toEqual([]);
  });
});

describe('buildTimeline', () => {
  it('ordena por fecha y agrega diffs por versión', () => {
    const t = buildTimeline([v3, v1, v2]);
    expect(t.map((e) => e.version.versionId)).toEqual(['v1', 'v2', 'v3']);
    expect(t[0]!.diffs.length).toBe(3); // primera versión
    expect(t[1]!.diffs.length).toBe(2); // amount + status
  });
});

describe('getCurrentVersion', () => {
  it('null si vacío', () => {
    expect(getCurrentVersion<InvoiceDoc>([])).toBeNull();
  });
  it('devuelve la más reciente', () => {
    expect(getCurrentVersion([v1, v3, v2])?.versionId).toBe('v3');
  });
});
