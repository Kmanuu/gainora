// ============================================================================
// ai.controller.ts — Endpoint del asistente IA conversacional
// ============================================================================
// A1.8: el usuario envía una pregunta + (opcional) historial conversacional;
// el backend la enriquece con un resumen del tenant antes de delegar en
// `aiAssistant.ts`. Sólo USERS de un tenant pueden usarlo; SUPERADMIN no.
// ============================================================================

import { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import { ask, type AssistantMessage, type TenantContextSummary } from '../services/aiAssistant.js';
import { computeTaxSummary } from './dashboard.controller.js';

// GET /v1/ai/status — capacidades IA activas en este server.
// El frontend lo lee para mostrar el botón con badge "configurado" o un
// aviso "pídeselo al admin" en lugar de descubrirlo al primer click.
export async function getStatus(_req: Request, res: Response) {
  const configured = Boolean(env.GEMINI_API_KEY);
  res.json({
    success: true,
    capabilities: {
      assistant: configured, // A1.8
      snapExpense: configured, // M0.2 (misma key Gemini)
    },
    needsConfig: configured ? [] : ['GEMINI_API_KEY'],
  });
}

const askSchema = z.object({
  question: z.string().min(1).max(2_000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(4_000),
      }),
    )
    .max(20)
    .default([]),
});

export async function postAsk(req: Request, res: Response) {
  const tenantId = req.user!.tenantId;
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'Pregunta inválida o demasiado larga.');
  }
  const { question, history } = parsed.data;

  const context = await buildContextForTenant(tenantId);

  const result = await ask({
    context,
    history: history as AssistantMessage[],
    question,
  });

  res.json({
    success: true,
    answer: result.answer,
    configured: result.configured,
  });
}

async function buildContextForTenant(tenantId: string): Promise<TenantContextSummary> {
  const tenant = await prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { name: true },
  });
  if (!tenant) throw new AppError(404, 'Tenant no encontrado');

  const year = new Date().getFullYear();
  const quarter = (Math.floor(new Date().getMonth() / 3) + 1) as 1 | 2 | 3 | 4;
  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year + 1, 0, 1));

  // Agregados del año en curso. Evitamos cargar facturas individuales para
  // no acabar mandando NIFs y emails de terceros al modelo en el contexto.
  // El cálculo fiscal del Q en curso lo delegamos en `computeTaxSummary` —
  // misma función que sirve al dashboard, así el asistente ve EXACTAMENTE
  // lo mismo que el usuario abre en pantalla.
  const [issuedAgg, pendingAgg, taxSummary] = await Promise.all([
    prisma.invoice.aggregate({
      where: {
        tenantId,
        issueDate: { gte: yearStart, lt: yearEnd },
        status: { in: ['ISSUED', 'PAID'] },
      },
      _count: true,
      _sum: { totalGross: true },
    }),
    prisma.invoice.aggregate({
      where: {
        tenantId,
        status: 'ISSUED',
        // Sin paymentId o con pago pendiente: pendiente de cobro real.
        payment: { status: { not: 'PAID' } },
      },
      _count: true,
      _sum: { totalGross: true },
    }),
    // computeTaxSummary lanza si no hay tenant (lo verificamos arriba).
    // Si por alguna razón fallara (datos inconsistentes), tratamos como
    // contexto degradado en lugar de tumbar la respuesta al usuario.
    computeTaxSummary(tenantId, year, quarter).catch(() => null),
  ]);

  const model303Result = taxSummary?.model303.result ?? 0;
  const model303Status = taxSummary?.model303.status ?? 'TO_PAY';
  const model130Estimate = taxSummary?.model130.estimate ?? 0;

  return {
    tenantName: tenant.name,
    fiscalYear: year,
    invoices: {
      totalIssued: issuedAgg._count,
      totalIssuedAmount: Number(issuedAgg._sum.totalGross ?? 0),
      pendingCollections: pendingAgg._count,
      pendingCollectionsAmount: Number(pendingAgg._sum.totalGross ?? 0),
    },
    taxCurrent: {
      quarter,
      model303Result,
      model303Status,
      model130Estimate,
    },
    upcomingDeadlines: nextDeadlinesPlaceholder(quarter, year),
  };
}

function nextDeadlinesPlaceholder(quarter: 1 | 2 | 3 | 4, year: number): string[] {
  const closingDate = (q: 1 | 2 | 3 | 4) => {
    // Plazos AEAT estándar del 303/130: 20 de abril, 20 julio, 20 octubre, 30 enero (del año siguiente).
    if (q === 1) return `20-abr-${year}`;
    if (q === 2) return `20-jul-${year}`;
    if (q === 3) return `20-oct-${year}`;
    return `30-ene-${year + 1}`;
  };
  return [`${closingDate(quarter)} → 303 Q${quarter}`, `${closingDate(quarter)} → 130 Q${quarter}`];
}
