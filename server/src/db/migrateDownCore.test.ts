import { describe, it, expect } from 'vitest';
import { parseArgs, planRollback } from './migrateDownCore';

describe('parseArgs', () => {
  it('parsea --to <name>', () => {
    expect(parseArgs(['--to', 'abc'])).toEqual({ to: 'abc' });
  });

  it('parsea --one', () => {
    expect(parseArgs(['--one'])).toEqual({ one: true });
  });

  it('parsea --dry-run', () => {
    expect(parseArgs(['--dry-run'])).toEqual({ dryRun: true });
  });

  it('combina flags', () => {
    expect(parseArgs(['--to', '0', '--dry-run'])).toEqual({
      to: '0',
      dryRun: true,
    });
  });

  it('devuelve vacío sin argumentos', () => {
    expect(parseArgs([])).toEqual({});
  });
});

const A = '20260422111002_phase_5_contracts';
const B = '20260428080000_add_is_demo_flag';
const C = '20260428081000_add_tax_criterion';
const D = '20260428090000_add_is_investment';
const APPLIED = [A, B, C, D];

describe('planRollback', () => {
  it('array vacío si no hay migraciones aplicadas', () => {
    expect(planRollback([], { one: true })).toEqual([]);
  });

  it('--one devuelve solo la última (orden inverso)', () => {
    expect(planRollback(APPLIED, { one: true })).toEqual([D]);
  });

  it('--to 0 devuelve todas en orden inverso', () => {
    expect(planRollback(APPLIED, { to: '0' })).toEqual([D, C, B, A]);
  });

  it('--to <name> devuelve solo las posteriores en orden inverso, sin tocar la objetivo', () => {
    expect(planRollback(APPLIED, { to: B })).toEqual([D, C]);
  });

  it('--to <última> devuelve vacío (nada que bajar)', () => {
    expect(planRollback(APPLIED, { to: D })).toEqual([]);
  });

  it('--to <primera> devuelve todas menos la primera', () => {
    expect(planRollback(APPLIED, { to: A })).toEqual([D, C, B]);
  });

  it('lanza si target no existe', () => {
    expect(() => planRollback(APPLIED, { to: 'no-existe' })).toThrow(/no encontrada/i);
  });

  it('lanza si no se pasa ningún criterio', () => {
    expect(() => planRollback(APPLIED, {})).toThrow(/falta argumento/i);
  });
});
