import { describe, it, expect, vi, beforeEach } from 'vitest';
import { generateNightlyInsights } from './aiNightlyInsights.js';

// Mock Prisma para no necesitar BD
vi.mock('../../lib/prisma.js', () => {
  const mockTenant = {
    id: 'tenant-1',
    name: 'Test Empresa SL',
    plan: 'PRO',
    taxCriterion: 'ACCRUAL',
  };

  return {
    default: {
      tenant: {
        findUnique: vi.fn().mockResolvedValue(mockTenant),
      },
      payment: {
        aggregate: vi.fn().mockResolvedValue({ _count: 2, _sum: { amountDue: 1500 } }),
        count: vi.fn().mockResolvedValue(1),
      },
      invoice: {
        count: vi.fn().mockResolvedValue(0),
        aggregate: vi.fn().mockResolvedValue({ _count: 3, _sum: { totalGross: 6000 } }),
      },
      client: {
        count: vi.fn().mockResolvedValue(8),
      },
      variableCost: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { amount: 800 }, _count: 5 }),
      },
    },
  };
});

// Mock del provider LLM para que devuelva respuesta válida
vi.mock('./provider.js', () => ({
  complete: vi.fn().mockResolvedValue({
    text: JSON.stringify({
      headline: 'Día productivo con cobros pendientes',
      score: 65,
      insights: [
        {
          type: 'cashflow',
          priority: 'high',
          title: '1 cobro vencido',
          body: 'Hay un cobro vencido que conviene reclamar pronto.',
          action: 'Ir a `/cobros`',
        },
      ],
      fiscalAlert: null,
      tomorrowPriority: 'Revisa los cobros vencidos en `/cobros`.',
    }),
    tokensIn: 100,
    tokensOut: 80,
    model: 'gemini-2.5-flash',
    isMock: false,
  }),
  isConfigured: vi.fn().mockReturnValue(true),
}));

// Mock fiscalCalendar
vi.mock('../fiscalCalendar.js', () => ({
  getFiscalDeadlines: vi.fn().mockReturnValue([]),
}));

describe('generateNightlyInsights', () => {
  beforeEach(() => vi.clearAllMocks());

  it('devuelve un resultado con estructura correcta', async () => {
    const result = await generateNightlyInsights('tenant-1');
    expect(result).toHaveProperty('tenantId', 'tenant-1');
    expect(result).toHaveProperty('tenantName', 'Test Empresa SL');
    expect(result).toHaveProperty('headline');
    expect(result).toHaveProperty('score');
    expect(result).toHaveProperty('insights');
    expect(result).toHaveProperty('fiscalAlert');
    expect(result).toHaveProperty('tomorrowPriority');
    expect(result).toHaveProperty('generatedAt');
  });

  it('score está entre 0 y 100', async () => {
    const result = await generateNightlyInsights('tenant-1');
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });

  it('insights es un array con máximo 4 elementos', async () => {
    const result = await generateNightlyInsights('tenant-1');
    expect(Array.isArray(result.insights)).toBe(true);
    expect(result.insights.length).toBeLessThanOrEqual(4);
  });

  it('cada insight tiene los campos requeridos', async () => {
    const result = await generateNightlyInsights('tenant-1');
    for (const insight of result.insights) {
      expect(insight).toHaveProperty('type');
      expect(insight).toHaveProperty('priority');
      expect(insight).toHaveProperty('title');
      expect(insight).toHaveProperty('body');
      expect(['high', 'medium', 'low']).toContain(insight.priority);
      expect(['fiscal', 'cashflow', 'clients', 'invoices', 'opportunity']).toContain(insight.type);
    }
  });

  it('headline no está vacío', async () => {
    const result = await generateNightlyInsights('tenant-1');
    expect(result.headline.length).toBeGreaterThan(0);
  });

  it('si el tenant no existe devuelve fallback sin explotar', async () => {
    const prismaModule = await import('../../lib/prisma.js');
    const prisma = prismaModule.default as unknown as Record<
      string,
      Record<string, ReturnType<typeof vi.fn>>
    >;
    prisma['tenant']['findUnique'].mockResolvedValueOnce(null);

    const result = await generateNightlyInsights('tenant-inexistente');
    expect(result).toHaveProperty('error');
    expect(result.insights.length).toBeGreaterThan(0);
  });

  it('si la IA responde texto no parseable devuelve fallback', async () => {
    const { complete } = await import('./provider.js');
    (complete as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      text: 'Esto no es JSON válido',
      tokensIn: 5,
      tokensOut: 5,
      model: 'gemini-2.5-flash',
      isMock: false,
    });

    const result = await generateNightlyInsights('tenant-1');
    expect(result.insights.length).toBeGreaterThan(0);
  });

  it('si la IA está en modo mock usa buildMockInsights', async () => {
    const { complete } = await import('./provider.js');
    (complete as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      text: '',
      tokensIn: 0,
      tokensOut: 0,
      model: 'mock',
      isMock: true,
    });

    const result = await generateNightlyInsights('tenant-1');
    expect(result.isMock).toBe(true);
    expect(result.insights.length).toBeGreaterThan(0);
  });

  it('si Prisma lanza error devuelve fallback gracioso', async () => {
    const prismaModule = await import('../../lib/prisma.js');
    const prisma = prismaModule.default as unknown as Record<
      string,
      Record<string, ReturnType<typeof vi.fn>>
    >;
    prisma['tenant']['findUnique'].mockRejectedValueOnce(new Error('DB connection lost'));

    const result = await generateNightlyInsights('tenant-1');
    expect(result.error).toBeDefined();
    expect(result.insights.length).toBeGreaterThan(0);
  });
});
