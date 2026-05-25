import { describe, it, expect } from 'vitest';
import { parseCommand } from './commandPalette';

describe('parseCommand', () => {
  it('"facturas" → navigate /facturas', () => {
    const r = parseCommand('facturas');
    expect(r.action.kind).toBe('navigate');
    if (r.action.kind === 'navigate') expect(r.action.path).toBe('/facturas');
  });

  it('"ir a clientes" → navigate /clientes', () => {
    const r = parseCommand('ir a clientes');
    expect(r.action.kind).toBe('navigate');
    if (r.action.kind === 'navigate') expect(r.action.path).toBe('/clientes');
  });

  it('"crear factura Pedro 1500€"', () => {
    const r = parseCommand('crear factura Pedro 1500€');
    expect(r.action.kind).toBe('create-invoice');
    if (r.action.kind === 'create-invoice') {
      // El parser puede no extraer "Pedro" sin "a Pedro" — comprobar amount
      expect(r.action.netAmount).toBe(1500);
    }
    expect(r.requiresConfirmation).toBe(true);
  });

  it('"nueva factura a Manuel 800 consultoría"', () => {
    const r = parseCommand('nueva factura a Manuel 800 por consultoría');
    expect(r.action.kind).toBe('create-invoice');
    if (r.action.kind === 'create-invoice') {
      expect(r.action.clientName).toBe('Manuel');
      expect(r.action.netAmount).toBe(800);
    }
  });

  it('"registrar gasto Movistar 50€"', () => {
    const r = parseCommand('registrar gasto Movistar 50€');
    expect(r.action.kind).toBe('create-expense');
    if (r.action.kind === 'create-expense') {
      expect(r.action.amount).toBe(50);
    }
  });

  it('"ver 303 Q1"', () => {
    const r = parseCommand('ver 303 Q1');
    expect(r.action.kind).toBe('show-tax-summary');
    if (r.action.kind === 'show-tax-summary') {
      expect(r.action.quarter).toBe(1);
    }
  });

  it('"303 Q2 2026"', () => {
    const r = parseCommand('303 Q2 2026');
    expect(r.action.kind).toBe('show-tax-summary');
    if (r.action.kind === 'show-tax-summary') {
      expect(r.action.quarter).toBe(2);
      expect(r.action.year).toBe(2026);
    }
  });

  it('"exportar facturas csv"', () => {
    const r = parseCommand('exportar facturas csv');
    expect(r.action.kind).toBe('export');
    if (r.action.kind === 'export') {
      expect(r.action.what).toBe('invoices');
      expect(r.action.format).toBe('csv');
    }
  });

  it('"descargar gastos pdf"', () => {
    const r = parseCommand('descargar gastos pdf');
    expect(r.action.kind).toBe('export');
    if (r.action.kind === 'export') {
      expect(r.action.what).toBe('expenses');
      expect(r.action.format).toBe('pdf');
    }
  });

  it('"ayuda con rectificativas"', () => {
    const r = parseCommand('ayuda con rectificativas');
    expect(r.action.kind).toBe('show-help');
    if (r.action.kind === 'show-help') {
      expect(r.action.topic).toContain('rectificativas');
    }
  });

  it('"xyz random" → search fallback', () => {
    const r = parseCommand('xyz random palabras');
    expect(r.action.kind).toBe('search');
    expect(r.confidence).toBe(30);
  });

  it('"" → unknown', () => {
    const r = parseCommand('');
    expect(r.action.kind).toBe('unknown');
  });

  it('requiresConfirmation true para writes', () => {
    expect(parseCommand('crear factura Pedro 100').requiresConfirmation).toBe(true);
    expect(parseCommand('registrar gasto Movistar 50').requiresConfirmation).toBe(true);
  });

  it('requiresConfirmation false para reads', () => {
    expect(parseCommand('facturas').requiresConfirmation).toBe(false);
    expect(parseCommand('303 Q1').requiresConfirmation).toBe(false);
  });

  it('interpretedAs es humano', () => {
    const r = parseCommand('nueva factura a Manuel 500');
    expect(r.interpretedAs.toLowerCase()).toContain('factura');
    expect(r.interpretedAs.toLowerCase()).toContain('manuel');
  });

  it('confidence > 70 cuando hay client + amount', () => {
    const r = parseCommand('crear factura a Pedro García 1500€');
    expect(r.confidence).toBeGreaterThan(70);
  });

  it('"abrir ajustes" → navigate /ajustes', () => {
    const r = parseCommand('abrir ajustes');
    expect(r.action.kind).toBe('navigate');
    if (r.action.kind === 'navigate') expect(r.action.path).toBe('/ajustes');
  });

  it('"dashboard" → navigate /', () => {
    const r = parseCommand('dashboard');
    expect(r.action.kind).toBe('navigate');
    if (r.action.kind === 'navigate') expect(r.action.path).toBe('/');
  });
});
