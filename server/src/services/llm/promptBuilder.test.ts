import { describe, it, expect } from 'vitest';
import {
  buildAssistantSystem,
  buildInvoiceReviewSystem,
  buildNightlyInsightsSystem,
  buildAdvisorSystem,
  type TenantAiContext,
} from './promptBuilder.js';

describe('buildAssistantSystem — estructura del prompt', () => {
  it('contiene las secciones clave sin contexto de usuario', () => {
    const prompt = buildAssistantSystem();
    expect(prompt).toContain('GainoraAI');
    expect(prompt).toContain('mejor amigo fiscal');
    expect(prompt).toContain('Modelo 303');
    expect(prompt).toContain('Modelo 130');
    expect(prompt).toContain('VeriFactu');
    expect(prompt).toContain('5 visiones');
    expect(prompt).toContain('Elena Vargas');
    expect(prompt).toContain('Marcus Kowalski');
    expect(prompt).toContain('Adriana Ferrer');
    expect(prompt).toContain('Diego Folch');
  });

  it('incluye reglas anti-trampa', () => {
    const prompt = buildAssistantSystem();
    expect(prompt).toContain('Trampa');
    expect(prompt).toContain('NUNCA inventes');
  });

  it('incluye rutas de la app', () => {
    const prompt = buildAssistantSystem();
    expect(prompt).toContain('/informes/303');
    expect(prompt).toContain('/facturas');
    expect(prompt).toContain('/cobros');
  });

  it('incluye contexto del usuario cuando se pasa', () => {
    const ctx: TenantAiContext = {
      userName: 'Ana García',
      tenantName: 'Diseño Ana SL',
      plan: 'PRO',
      taxCriterion: 'ACCRUAL',
      irpfRate: 15,
      activeClients: 12,
      mrr: 3200,
      pendingPaymentsCount: 2,
      pendingPaymentsAmount: 850,
      overduePaymentsCount: 1,
      currentQLabel: '2T (abril-junio) 2026',
      draftInvoicesCount: 0,
      issuedUnpaidInvoicesCount: 3,
    };
    const prompt = buildAssistantSystem(ctx);
    expect(prompt).toContain('Ana García');
    expect(prompt).toContain('Diseño Ana SL');
    expect(prompt).toContain('PRO');
    expect(prompt).toContain('15%');
    expect(prompt).toContain('2T');
    expect(prompt).toContain('3200.00 €');
  });

  it('incluye alerta si hay cobros vencidos', () => {
    const ctx: TenantAiContext = {
      overduePaymentsCount: 3,
      alerts: ['3 cobro(s) vencido(s) sin pagar — revisa `/cobros`'],
    };
    const prompt = buildAssistantSystem(ctx);
    expect(prompt).toContain('vencido');
    expect(prompt).toContain('/cobros');
  });

  it('incluye próximas obligaciones fiscales', () => {
    const ctx: TenantAiContext = {
      fiscalCalendarUpcoming: ['Modelo 303 Q2 2026 — plazo en 5 día(s) (20/07/2026)'],
    };
    const prompt = buildAssistantSystem(ctx);
    expect(prompt).toContain('Modelo 303');
    expect(prompt).toContain('5 día');
  });

  it('incluye criterio CASH cuando corresponde', () => {
    const ctx: TenantAiContext = { taxCriterion: 'CASH' };
    const prompt = buildAssistantSystem(ctx);
    expect(prompt).toContain('Caja');
  });

  it('incluye criterio Devengo cuando corresponde', () => {
    const ctx: TenantAiContext = { taxCriterion: 'ACCRUAL' };
    const prompt = buildAssistantSystem(ctx);
    expect(prompt).toContain('Devengo');
  });
});

describe('buildInvoiceReviewSystem — prompt revisor', () => {
  it('contiene instrucciones de formato JSON', () => {
    const prompt = buildInvoiceReviewSystem();
    expect(prompt).toContain('"severity"');
    expect(prompt).toContain('"issues"');
    expect(prompt).toContain('"summary"');
  });

  it('contiene tipos de errores a detectar', () => {
    const prompt = buildInvoiceReviewSystem();
    expect(prompt).toContain('NIF');
    expect(prompt).toContain('EU_INTRA');
    expect(prompt).toContain('rectificativa');
    expect(prompt).toContain('IRPF');
  });

  it('contiene el modo GainoraAI', () => {
    const prompt = buildInvoiceReviewSystem();
    expect(prompt).toContain('Revisor de Facturas');
  });
});

describe('buildNightlyInsightsSystem — prompt análisis nocturno', () => {
  it('contiene formato JSON de respuesta', () => {
    const prompt = buildNightlyInsightsSystem();
    expect(prompt).toContain('"headline"');
    expect(prompt).toContain('"score"');
    expect(prompt).toContain('"insights"');
    expect(prompt).toContain('"fiscalAlert"');
    expect(prompt).toContain('"tomorrowPriority"');
  });

  it('contiene criterios del score', () => {
    const prompt = buildNightlyInsightsSystem();
    expect(prompt).toContain('0-100');
    expect(prompt).toContain('cobros');
    expect(prompt).toContain('cashflow');
  });

  it('contiene las 5 visiones', () => {
    const prompt = buildNightlyInsightsSystem();
    expect(prompt).toContain('Elena');
    expect(prompt).toContain('Marcus');
    expect(prompt).toContain('Adriana');
  });
});

describe('buildAdvisorSystem — modo asesor', () => {
  it('incluye el nombre del asesor', () => {
    const prompt = buildAdvisorSystem('Carlos Ruiz');
    expect(prompt).toContain('Carlos Ruiz');
  });

  it('modo asesor menciona que el interlocutor es profesional', () => {
    const prompt = buildAdvisorSystem();
    expect(prompt).toContain('asesor fiscal');
    expect(prompt).toContain('profesional');
  });
});
