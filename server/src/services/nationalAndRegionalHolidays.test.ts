import { describe, it, expect } from 'vitest';
import {
  getHolidays,
  isHoliday,
  isWeekend,
  nextBusinessDay,
  businessDaysBetween,
} from './nationalAndRegionalHolidays.js';

describe('isWeekend', () => {
  it('sábado', () => {
    expect(isWeekend('2026-05-23')).toBe(true); // sábado
  });
  it('domingo', () => {
    expect(isWeekend('2026-05-24')).toBe(true);
  });
  it('lunes', () => {
    expect(isWeekend('2026-05-25')).toBe(false);
  });
});

describe('isHoliday', () => {
  it('Año Nuevo es festivo nacional', () => {
    expect(isHoliday('2026-01-01')).toBe(true);
  });
  it('25 dic es festivo', () => {
    expect(isHoliday('2026-12-25')).toBe(true);
  });
  it('día normal no es festivo', () => {
    expect(isHoliday('2026-05-25')).toBe(false);
  });
  it('San Isidro Madrid → festivo regional', () => {
    expect(isHoliday('2026-05-15', 'MADRID')).toBe(true);
    expect(isHoliday('2026-05-15', 'CATALUNA')).toBe(false);
  });
  it('San Juan Cataluña → festivo regional', () => {
    expect(isHoliday('2026-06-24', 'CATALUNA')).toBe(true);
    expect(isHoliday('2026-06-24', 'MADRID')).toBe(false);
  });
});

describe('getHolidays', () => {
  it('incluye todos los nacionales fijos en 2026', () => {
    const set = getHolidays(2026);
    expect(set.has('2026-01-01')).toBe(true);
    expect(set.has('2026-12-08')).toBe(true);
    expect(set.has('2026-10-12')).toBe(true);
  });

  it('con región añade autonómicos', () => {
    const madrid = getHolidays(2026, 'MADRID');
    expect(madrid.has('2026-05-15')).toBe(true);
    expect(madrid.has('2026-01-01')).toBe(true);
  });

  it('año futuro sólo devuelve fijos', () => {
    const set = getHolidays(2030);
    expect(set.has('2030-01-01')).toBe(true);
    expect(set.has('2030-12-25')).toBe(true);
    expect(set.size).toBeGreaterThan(5);
  });
});

describe('nextBusinessDay', () => {
  it('lunes normal → mismo día', () => {
    expect(nextBusinessDay('2026-05-25')).toBe('2026-05-25');
  });
  it('sábado → lunes siguiente', () => {
    expect(nextBusinessDay('2026-05-23')).toBe('2026-05-25');
  });
  it('Año Nuevo (jueves 2026) → viernes 2 ene', () => {
    expect(nextBusinessDay('2026-01-01')).toBe('2026-01-02');
  });
  it('viernes santo + sábado + domingo → lunes', () => {
    // 2026-04-03 viernes santo, 04 sábado, 05 domingo → 06 (festivo regional MAD?)
    // En MADRID no es festivo regional el 06, pero sí en CAT/VAL
    expect(nextBusinessDay('2026-04-03', 'MADRID')).toBe('2026-04-06');
    expect(nextBusinessDay('2026-04-03', 'CATALUNA')).toBe('2026-04-07');
  });
});

describe('businessDaysBetween', () => {
  it('lun a vie misma semana → 5', () => {
    expect(businessDaysBetween('2026-05-25', '2026-05-29')).toBe(5);
  });
  it('incluye fin de semana → sólo cuenta hábiles', () => {
    expect(businessDaysBetween('2026-05-25', '2026-05-31')).toBe(5);
  });
  it('from > to → 0', () => {
    expect(businessDaysBetween('2026-05-29', '2026-05-25')).toBe(0);
  });
  it('semana con festivo → resta', () => {
    // Semana del 1 ene 2026 (jueves) — sólo 4 hábiles vie-vie
    expect(businessDaysBetween('2026-01-01', '2026-01-02')).toBe(1); // jueves festivo, viernes hábil
  });
});
