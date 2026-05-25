import { describe, it, expect } from 'vitest';
import { parseWhatsAppMessage, parseYesNoResponse } from './messageParser';

describe('parseWhatsAppMessage — intents conversacionales', () => {
  it('"hola" → greeting', () => {
    const r = parseWhatsAppMessage('hola');
    expect(r.intent).toBe('greeting');
    expect(r.confirmationMessage.toLowerCase()).toContain('soy gainora');
  });

  it('"gracias" → thanks', () => {
    const r = parseWhatsAppMessage('gracias');
    expect(r.intent).toBe('thanks');
  });

  it('"ayuda" → help con lista de comandos', () => {
    const r = parseWhatsAppMessage('ayuda');
    expect(r.intent).toBe('help');
    expect(r.confirmationMessage).toContain('crea factura');
  });

  it('"stop" → unsubscribe', () => {
    const r = parseWhatsAppMessage('stop');
    expect(r.intent).toBe('unsubscribe');
  });
});

describe('parseWhatsAppMessage — crear factura', () => {
  it('intent + cliente + importe extraídos', () => {
    const r = parseWhatsAppMessage('crea factura a Pedro García 1500€');
    expect(r.intent).toBe('create-invoice');
    expect(r.entities.clientName).toBe('Pedro García');
    expect(r.entities.amount).toBe(1500);
    expect(r.requiresConfirmation).toBe(true);
  });

  it('confirmación cita cliente y importe', () => {
    const r = parseWhatsAppMessage('crea factura a Pedro 1500');
    expect(r.confirmationMessage).toContain('Pedro');
    expect(r.confirmationMessage).toContain('1500€');
    expect(r.confirmationMessage.toLowerCase()).toContain('confirmas');
  });

  it('falta cliente → pide info', () => {
    const r = parseWhatsAppMessage('crear factura');
    expect(r.confirmationMessage.toLowerCase()).toContain('necesito');
  });

  it('extrae concepto', () => {
    const r = parseWhatsAppMessage('nueva factura a Manuel 800 por consultoría');
    expect(r.entities.concept).toContain('consultoría');
  });

  it('amount con coma se parsea como decimal', () => {
    const r = parseWhatsAppMessage('factura a Pedro 1500,50');
    expect(r.entities.amount).toBe(1500.5);
  });
});

describe('parseWhatsAppMessage — gastos', () => {
  it('detect create-expense', () => {
    const r = parseWhatsAppMessage('anota gasto de Movistar 50€');
    expect(r.intent).toBe('create-expense');
    expect(r.entities.amount).toBe(50);
  });

  it('falta importe → pide info', () => {
    const r = parseWhatsAppMessage('registrar gasto');
    expect(r.confirmationMessage.toLowerCase()).toContain('necesito');
  });
});

describe('parseWhatsAppMessage — queries', () => {
  it('"cuánto tengo pendiente" → query-balance', () => {
    const r = parseWhatsAppMessage('cuánto tengo pendiente');
    expect(r.intent).toBe('query-balance');
  });

  it('"cuánto pago el 303" → query-tax', () => {
    const r = parseWhatsAppMessage('cuánto pago el 303');
    expect(r.intent).toBe('query-tax');
  });

  it('"facturas sin cobrar" → query-pending-invoices', () => {
    const r = parseWhatsAppMessage('facturas sin cobrar');
    expect(r.intent).toBe('query-pending-invoices');
  });

  it('detecta período "este mes"', () => {
    const r = parseWhatsAppMessage('qué gasté este mes');
    expect(r.entities.period).toBe('this-month');
  });

  it('detecta período "este trimestre"', () => {
    const r = parseWhatsAppMessage('cuánto pago el iva este trimestre');
    expect(r.entities.period).toBe('this-quarter');
  });
});

describe('parseWhatsAppMessage — desconocido', () => {
  it('texto raro → unknown', () => {
    const r = parseWhatsAppMessage('xyzabcd 123 random');
    expect(r.intent).toBe('unknown');
    expect(r.confirmationMessage.toLowerCase()).toContain('no entendí');
  });

  it('vacío → unknown', () => {
    const r = parseWhatsAppMessage('');
    expect(r.intent).toBe('unknown');
  });

  it('confidence baja en unknown', () => {
    const r = parseWhatsAppMessage('xyz');
    expect(r.confidence).toBeLessThan(50);
  });
});

describe('parseWhatsAppMessage — requiresConfirmation', () => {
  it('write actions requieren confirmación', () => {
    expect(parseWhatsAppMessage('crea factura a P 100').requiresConfirmation).toBe(true);
    expect(parseWhatsAppMessage('anota gasto Movistar 50').requiresConfirmation).toBe(true);
  });

  it('queries NO requieren confirmación', () => {
    expect(parseWhatsAppMessage('cuánto tengo').requiresConfirmation).toBe(false);
    expect(parseWhatsAppMessage('hola').requiresConfirmation).toBe(false);
  });
});

describe('parseYesNoResponse', () => {
  it('"sí" → yes', () => {
    expect(parseYesNoResponse('sí')).toBe('yes');
    expect(parseYesNoResponse('si')).toBe('yes');
    expect(parseYesNoResponse('vale')).toBe('yes');
    expect(parseYesNoResponse('adelante')).toBe('yes');
    expect(parseYesNoResponse('👍')).toBe('yes');
  });

  it('"no" → no', () => {
    expect(parseYesNoResponse('no')).toBe('no');
    expect(parseYesNoResponse('cancela')).toBe('no');
    expect(parseYesNoResponse('❌')).toBe('no');
  });

  it('texto raro → unknown', () => {
    expect(parseYesNoResponse('quizás')).toBe('unknown');
  });
});
