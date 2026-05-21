import { describe, it, expect } from 'vitest';
import {
  daysUntil,
  getFiscalDeadlines,
  getUpcomingDeadlines,
  nextBusinessDay,
  type FiscalModelKey,
} from './fiscalCalendar.js';

describe('nextBusinessDay', () => {
  it('un lunes laborable se queda igual', () => {
    const lun = new Date(Date.UTC(2026, 0, 5)); // lunes
    expect(nextBusinessDay(lun).toISOString()).toBe(lun.toISOString());
  });

  it('un sábado pasa al lunes', () => {
    const sab = new Date(Date.UTC(2026, 0, 3));
    const lun = new Date(Date.UTC(2026, 0, 5));
    expect(nextBusinessDay(sab).toISOString()).toBe(lun.toISOString());
  });

  it('un domingo pasa al lunes', () => {
    const dom = new Date(Date.UTC(2026, 0, 4));
    const lun = new Date(Date.UTC(2026, 0, 5));
    expect(nextBusinessDay(dom).toISOString()).toBe(lun.toISOString());
  });

  it('el 1 de enero (festivo) pasa al primer día hábil siguiente', () => {
    const ano = new Date(Date.UTC(2026, 0, 1)); // jueves año nuevo
    const next = nextBusinessDay(ano);
    expect(next.getUTCDate()).toBe(2); // viernes 2
    expect(next.getUTCMonth()).toBe(0);
  });

  it('el 12 de octubre (Hispanidad) pasa al siguiente día hábil', () => {
    const hisp = new Date(Date.UTC(2026, 9, 12)); // lunes 12 oct
    const next = nextBusinessDay(hisp);
    expect(next.getUTCDate()).toBeGreaterThan(12);
  });
});

describe('getFiscalDeadlines', () => {
  it('genera los 4 plazos trimestrales para el modelo 303', () => {
    const all = getFiscalDeadlines(2026, ['MOD_303']);
    const m303 = all.filter((d) => d.model === 'MOD_303');
    expect(m303).toHaveLength(4);
    expect(m303[0].quarter).toBe(1);
    expect(m303[0].fiscalYear).toBe(2026);
  });

  it('Q4 del 303 cae en enero del año siguiente', () => {
    const m303 = getFiscalDeadlines(2026, ['MOD_303']);
    const q4 = m303.find((d) => d.quarter === 4)!;
    expect(q4.originalDate.getUTCFullYear()).toBe(2027);
    expect(q4.originalDate.getUTCMonth()).toBe(0); // enero
    expect(q4.originalDate.getUTCDate()).toBe(30);
  });

  it('modelo 390 cae el 30 de enero del año siguiente', () => {
    const all = getFiscalDeadlines(2026, ['MOD_390']);
    const m390 = all.find((d) => d.model === 'MOD_390')!;
    expect(m390.originalDate.getUTCFullYear()).toBe(2027);
    expect(m390.originalDate.getUTCMonth()).toBe(0);
    expect(m390.originalDate.getUTCDate()).toBe(30);
    expect(m390.quarter).toBeNull();
  });

  it('modelo 347 cae el 28 de febrero del año siguiente', () => {
    const all = getFiscalDeadlines(2026, ['MOD_347']);
    const m347 = all.find((d) => d.model === 'MOD_347')!;
    expect(m347.originalDate.getUTCFullYear()).toBe(2027);
    expect(m347.originalDate.getUTCMonth()).toBe(1); // febrero
    expect(m347.originalDate.getUTCDate()).toBe(28);
  });

  it('modelo 100 cae el 30 de junio del año siguiente', () => {
    const all = getFiscalDeadlines(2026, ['MOD_100']);
    const m100 = all.find((d) => d.model === 'MOD_100')!;
    expect(m100.originalDate.getUTCFullYear()).toBe(2027);
    expect(m100.originalDate.getUTCMonth()).toBe(5);
    expect(m100.originalDate.getUTCDate()).toBe(30);
  });

  it('si applicableModels filtra, no devuelve otros', () => {
    const only390 = getFiscalDeadlines(2026, ['MOD_390']);
    expect(only390.every((d) => d.model === 'MOD_390')).toBe(true);
  });

  it('sin filtro de modelos devuelve todos los soportados', () => {
    const all = getFiscalDeadlines(2026);
    const models = new Set(all.map((d) => d.model));
    expect(models.has('MOD_303')).toBe(true);
    expect(models.has('MOD_130')).toBe(true);
    expect(models.has('MOD_390')).toBe(true);
    expect(models.has('MOD_347')).toBe(true);
    expect(models.has('MOD_100')).toBe(true);
  });

  it('devuelve la lista ordenada ascendentemente por date', () => {
    const all = getFiscalDeadlines(2026, ['MOD_303', 'MOD_390', 'MOD_100']);
    for (let i = 1; i < all.length; i++) {
      expect(all[i].date.getTime() >= all[i - 1].date.getTime()).toBe(true);
    }
  });

  it('si el día 20 cae en sábado, date != originalDate y date es posterior', () => {
    // 20 julio 2024 fue sábado
    const all = getFiscalDeadlines(2024, ['MOD_303']);
    const q2 = all.find((d) => d.quarter === 2)!;
    expect(q2.originalDate.getUTCDay()).toBe(6); // sábado
    expect(q2.date.getTime()).toBeGreaterThan(q2.originalDate.getTime());
    expect(q2.date.getUTCDay()).toBe(1); // lunes
  });
});

describe('getUpcomingDeadlines', () => {
  it('devuelve plazos dentro de la ventana, ordenados', () => {
    const today = new Date(Date.UTC(2026, 3, 10)); // 10 abril 2026 (justo antes del Q1)
    const upcoming = getUpcomingDeadlines(today, { withinDays: 15 });
    expect(upcoming.length).toBeGreaterThan(0);
    expect(upcoming[0].date.getTime()).toBeGreaterThanOrEqual(today.getTime());
  });

  it('excluye plazos ya pasados por defecto', () => {
    const today = new Date(Date.UTC(2026, 4, 1)); // mayo
    const upcoming = getUpcomingDeadlines(today, { withinDays: 365 });
    expect(upcoming.every((d) => d.date >= today)).toBe(true);
  });

  it('incluye plazos del año anterior si caen en enero/febrero del actual', () => {
    const today = new Date(Date.UTC(2026, 0, 15)); // 15 enero 2026
    const upcoming = getUpcomingDeadlines(today, {
      withinDays: 60,
      applicableModels: ['MOD_390', 'MOD_303'],
    });
    // El 390 de 2025 cae 30 enero 2026 — debe estar
    const m390 = upcoming.find((d) => d.model === 'MOD_390' && d.fiscalYear === 2025);
    expect(m390).toBeDefined();
  });

  it('respeta el filtro applicableModels', () => {
    const today = new Date(Date.UTC(2026, 3, 1));
    const onlyPro: FiscalModelKey[] = ['MOD_303', 'MOD_130'];
    const upcoming = getUpcomingDeadlines(today, { withinDays: 30, applicableModels: onlyPro });
    expect(upcoming.every((d) => onlyPro.includes(d.model))).toBe(true);
  });

  it('withinDays=0 no devuelve nada', () => {
    const today = new Date(Date.UTC(2026, 3, 1));
    expect(getUpcomingDeadlines(today, { withinDays: 0 })).toHaveLength(0);
  });
});

describe('daysUntil', () => {
  it('hoy → hoy es 0', () => {
    const today = new Date(Date.UTC(2026, 3, 15));
    expect(daysUntil(today, today)).toBe(0);
  });

  it('hoy → mañana es 1', () => {
    const today = new Date(Date.UTC(2026, 3, 15));
    const tomorrow = new Date(Date.UTC(2026, 3, 16));
    expect(daysUntil(today, tomorrow)).toBe(1);
  });

  it('ignora horas dentro del día', () => {
    const dawn = new Date(Date.UTC(2026, 3, 15, 1));
    const dusk = new Date(Date.UTC(2026, 3, 15, 23));
    expect(daysUntil(dawn, dusk)).toBe(0);
  });

  it('hoy → 7 días después es 7', () => {
    const today = new Date(Date.UTC(2026, 3, 15));
    const future = new Date(Date.UTC(2026, 3, 22));
    expect(daysUntil(today, future)).toBe(7);
  });
});
