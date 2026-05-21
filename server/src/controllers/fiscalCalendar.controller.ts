// ============================================================================
// fiscalCalendar.controller.ts — Plazos AEAT del tenant
// ============================================================================
// GET /api/v1/fiscal-calendar/upcoming — próximos plazos del autónomo.
//
// Los modelos aplicables vienen de `tenant.settings.applicableModels`. Si no
// están configurados, asumimos perfil profesional estándar (303, 130, 390,
// 347, 100). El usuario puede editar esto desde Ajustes (UI futura).
// ============================================================================

import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma.js';
import {
  getUpcomingDeadlines,
  daysUntil,
  type FiscalModelKey,
} from '../services/fiscalCalendar.js';

// Defaults mínimos: solo modelos que TODO autónomo en estimación directa
// presenta seguro (303 trimestral IVA + 130 trimestral IRPF). Resto (390
// anual, 347 operaciones con terceros, 349 intracom, 111/115 retenciones,
// 100 renta) se activan cuando el usuario los configura en sus ajustes o
// cuando detectamos operaciones que los justifican (ej. factura EU → 349).
// Decisión Elena+Adriana 2026-05-21: evita confundir a autónomos nuevos
// con avisos de modelos que no aplican a ellos.
const DEFAULT_APPLICABLE_MODELS: FiscalModelKey[] = ['MOD_303', 'MOD_130'];

const ALL_VALID_MODELS: FiscalModelKey[] = [
  'MOD_303',
  'MOD_130',
  'MOD_111',
  'MOD_115',
  'MOD_349',
  'MOD_390',
  'MOD_347',
  'MOD_184',
  'MOD_100',
];

export async function getUpcoming(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const tenantId = req.user!.tenantId;
    const withinDaysRaw = Number(req.query.withinDays ?? 30);
    const withinDays = Number.isFinite(withinDaysRaw)
      ? Math.min(365, Math.max(1, withinDaysRaw))
      : 30;

    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    const settings = (tenant?.settings ?? {}) as Record<string, unknown>;
    const raw = settings.applicableModels;
    const applicableModels =
      Array.isArray(raw) && raw.length > 0
        ? (raw.filter((m): m is FiscalModelKey =>
            ALL_VALID_MODELS.includes(m as FiscalModelKey),
          ) as FiscalModelKey[])
        : DEFAULT_APPLICABLE_MODELS;

    const today = new Date();
    const deadlines = getUpcomingDeadlines(today, { withinDays, applicableModels });

    const data = deadlines.map((d) => ({
      date: d.date.toISOString(),
      originalDate: d.originalDate.toISOString(),
      model: d.model,
      label: d.label,
      periodLabel: d.periodLabel,
      fiscalYear: d.fiscalYear,
      quarter: d.quarter,
      daysUntil: daysUntil(today, d.date),
      adjustedForHoliday: d.date.getTime() !== d.originalDate.getTime(),
    }));

    res.json({
      success: true,
      data: {
        today: today.toISOString(),
        withinDays,
        applicableModels,
        deadlines: data,
      },
    });
  } catch (error) {
    next(error);
  }
}
