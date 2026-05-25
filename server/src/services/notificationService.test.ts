import { describe, it, expect, vi } from 'vitest';
import {
  publishInsightAsNotification,
  stableHash,
  listUnreadSorted,
  type Notification,
  type NotificationDeps,
} from './notificationService';
import type { Insight } from './fiscalOpportunities';

const sampleInsight: Insight = {
  ruleId: 'new-autonomo-irpf-reduced',
  severity: 'warning',
  title: 'Test',
  body: 'Body',
  reference: 'Art X',
  suggestedAction: 'Action',
  metadata: { yearsAsFreelance: 2, currentRate: 0.15 },
};

function mkDeps(): NotificationDeps & {
  inserted: Notification[];
  existing: Map<string, Notification>;
} {
  const inserted: Notification[] = [];
  const existing = new Map<string, Notification>();
  return {
    inserted,
    existing,
    findByDedupKey: vi.fn(
      async (tenantId: string, key: string) => existing.get(`${tenantId}:${key}`) ?? null,
    ),
    insert: vi.fn(async (n) => {
      const full: Notification = {
        ...n,
        id: `n-${inserted.length}`,
        createdAt: new Date().toISOString(),
        readAt: null,
      };
      inserted.push(full);
      existing.set(`${full.tenantId}:${full.dedupKey}`, full);
      return full;
    }),
    list: vi.fn(async (tenantId: string, opts) => {
      let out = inserted.filter((n) => n.tenantId === tenantId);
      if (opts.unreadOnly) out = out.filter((n) => n.readAt === null);
      if (opts.limit) out = out.slice(0, opts.limit);
      return out;
    }),
    markRead: vi.fn(async (_tenantId: string, id: string) => {
      const n = inserted.find((x) => x.id === id);
      if (n) n.readAt = new Date().toISOString();
    }),
  };
}

describe('stableHash', () => {
  it('mismo objeto produce misma hash', () => {
    expect(stableHash({ a: 1, b: 2 })).toBe(stableHash({ b: 2, a: 1 }));
  });

  it('objetos distintos producen hash distintas', () => {
    expect(stableHash({ a: 1 })).not.toBe(stableHash({ a: 2 }));
  });

  it('null y undefined se tratan igual', () => {
    expect(stableHash(null)).toBe(stableHash(undefined));
  });

  it('primitivos se convierten a string', () => {
    expect(stableHash(42)).toBe('42');
    expect(stableHash('x')).toBe('x');
  });
});

describe('publishInsightAsNotification', () => {
  it('inserta si no existe', async () => {
    const deps = mkDeps();
    const result = await publishInsightAsNotification('tenant-1', sampleInsight, deps);
    expect(deps.inserted).toHaveLength(1);
    expect(result.title).toBe('Test');
    expect(result.kind).toBe('fiscal-insight');
    expect(result.severity).toBe('warning');
    expect(result.dedupKey).toContain('new-autonomo-irpf-reduced');
  });

  it('no duplica si ya existe por dedupKey', async () => {
    const deps = mkDeps();
    await publishInsightAsNotification('t1', sampleInsight, deps);
    await publishInsightAsNotification('t1', sampleInsight, deps);
    expect(deps.inserted).toHaveLength(1);
  });

  it('inserta separadamente para tenants distintos', async () => {
    const deps = mkDeps();
    await publishInsightAsNotification('t1', sampleInsight, deps);
    await publishInsightAsNotification('t2', sampleInsight, deps);
    expect(deps.inserted).toHaveLength(2);
  });

  it('inserta separadamente si metadata cambia', async () => {
    const deps = mkDeps();
    await publishInsightAsNotification('t1', sampleInsight, deps);
    await publishInsightAsNotification(
      't1',
      { ...sampleInsight, metadata: { yearsAsFreelance: 1, currentRate: 0.15 } },
      deps,
    );
    expect(deps.inserted).toHaveLength(2);
  });
});

describe('listUnreadSorted', () => {
  it('ordena por severity', async () => {
    const deps = mkDeps();
    // Insertar en orden mezclado
    await deps.insert({
      tenantId: 't1',
      kind: 'fiscal-insight',
      severity: 'info',
      title: 'i',
      body: '',
      dedupKey: 'a',
    });
    await deps.insert({
      tenantId: 't1',
      kind: 'fiscal-insight',
      severity: 'critical',
      title: 'c',
      body: '',
      dedupKey: 'b',
    });
    await deps.insert({
      tenantId: 't1',
      kind: 'fiscal-insight',
      severity: 'warning',
      title: 'w',
      body: '',
      dedupKey: 'c',
    });
    const out = await listUnreadSorted('t1', deps);
    expect(out.map((n) => n.severity)).toEqual(['critical', 'warning', 'info']);
  });

  it('filtra por tenant', async () => {
    const deps = mkDeps();
    await deps.insert({
      tenantId: 't1',
      kind: 'fiscal-insight',
      severity: 'critical',
      title: 'a',
      body: '',
      dedupKey: 'a',
    });
    await deps.insert({
      tenantId: 't2',
      kind: 'fiscal-insight',
      severity: 'critical',
      title: 'b',
      body: '',
      dedupKey: 'b',
    });
    const out = await listUnreadSorted('t1', deps);
    expect(out).toHaveLength(1);
    expect(out[0]!.tenantId).toBe('t1');
  });

  it('markRead retira de la lista unread', async () => {
    const deps = mkDeps();
    const n = await deps.insert({
      tenantId: 't1',
      kind: 'manual',
      severity: 'info',
      title: 'x',
      body: '',
      dedupKey: 'x',
    });
    expect((await listUnreadSorted('t1', deps)).length).toBe(1);
    await deps.markRead('t1', n.id);
    expect((await listUnreadSorted('t1', deps)).length).toBe(0);
  });
});
