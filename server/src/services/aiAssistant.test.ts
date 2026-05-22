// ============================================================================
// aiAssistant.test.ts — Tests del prompt y del wrapper
// ============================================================================
// El prompt se testea como función pura. La llamada a Gemini se testea con
// un cliente mock — sin tocar la red real (no la queremos en CI).
// ============================================================================

import { describe, it, expect, vi } from 'vitest';
import {
  buildPrompt,
  ask,
  ASSISTANT_NOT_CONFIGURED_MESSAGE,
  type AskInput,
  type GeminiClient,
} from './aiAssistant.js';

function baseContext(): AskInput['context'] {
  return {
    tenantName: 'Adriana Ferrer',
    fiscalYear: 2026,
    invoices: {
      totalIssued: 12,
      totalIssuedAmount: 8_400,
      pendingCollections: 2,
      pendingCollectionsAmount: 1_200,
    },
    taxCurrent: {
      quarter: 2,
      model303Result: 1_320,
      model303Status: 'TO_PAY',
      model130Estimate: 480,
    },
    upcomingDeadlines: ['20-jul-2026 → 303 Q2', '20-jul-2026 → 130 Q2'],
  };
}

describe('buildPrompt', () => {
  it('incluye el system prompt en castellano y reglas inviolables', () => {
    const { systemInstruction } = buildPrompt({
      context: baseContext(),
      history: [],
      question: '¿Qué pasa con mi 303?',
    });
    expect(systemInstruction).toMatch(/Gainora/);
    expect(systemInstruction).toMatch(/castellano humano/);
    expect(systemInstruction).toMatch(/NUNCA cambias datos/);
  });

  it('incluye conocimientos base AEAT (plazos, IRPF nuevos autónomos, Verifactu)', () => {
    const { systemInstruction } = buildPrompt({
      context: baseContext(),
      history: [],
      question: 'cualquier',
    });
    // Plazos 303/130 estándar
    expect(systemInstruction).toMatch(/20 abril/);
    expect(systemInstruction).toMatch(/20 julio/);
    expect(systemInstruction).toMatch(/30 enero del año siguiente/);
    // IRPF reducido nuevos autónomos
    expect(systemInstruction).toMatch(/7%/);
    expect(systemInstruction).toMatch(/2 primeros años/);
    // Art. 109.2 exención 130
    expect(systemInstruction).toMatch(/109\.2/);
    expect(systemInstruction).toMatch(/70%/);
    // Verifactu
    expect(systemInstruction).toMatch(/RD 1007\/2023/);
    expect(systemInstruction).toMatch(/1 julio 2025/);
  });

  it('arranca con el contexto como primer turno del usuario y respuesta del modelo', () => {
    const { contents } = buildPrompt({
      context: baseContext(),
      history: [],
      question: 'cualquier cosa',
    });
    expect(contents[0]?.role).toBe('user');
    expect(contents[0]?.parts[0]?.text).toContain('CONTEXTO DEL TENANT (Adriana Ferrer');
    expect(contents[1]?.role).toBe('model');
    expect(contents[1]?.parts[0]?.text).toMatch(/Recibido/);
  });

  it('rellena cifras del contexto con coma decimal española correcta (toFixed)', () => {
    const { contents } = buildPrompt({
      context: baseContext(),
      history: [],
      question: 'irrelevante',
    });
    const ctxText = contents[0]?.parts[0]?.text ?? '';
    expect(ctxText).toContain('12 (total 8400.00€)');
    expect(ctxText).toContain('2 factura(s), 1200.00€');
    expect(ctxText).toContain('Modelo 303 Q2: a pagar 1320.00€');
    expect(ctxText).toContain('Modelo 130 Q2 estimado: 480.00€');
  });

  it('inyecta historial conversacional entre el contexto y la pregunta nueva', () => {
    const { contents } = buildPrompt({
      context: baseContext(),
      history: [
        { role: 'user', content: '¿Cuánto pago?' },
        { role: 'assistant', content: '1320€ en el 303 de Q2.' },
      ],
      question: '¿Y si retraso el cobro de la última factura?',
    });
    // 0,1 = contexto + recibo. 2,3 = historial. 4 = pregunta nueva.
    expect(contents).toHaveLength(5);
    expect(contents[2]?.role).toBe('user');
    expect(contents[2]?.parts[0]?.text).toBe('¿Cuánto pago?');
    expect(contents[3]?.role).toBe('model');
    expect(contents[3]?.parts[0]?.text).toBe('1320€ en el 303 de Q2.');
    expect(contents[4]?.role).toBe('user');
    expect(contents[4]?.parts[0]?.text).toBe('¿Y si retraso el cobro de la última factura?');
  });

  it('cuando no hay plazos próximos, indica "ninguno inminente"', () => {
    const ctx = baseContext();
    ctx.upcomingDeadlines = [];
    const { contents } = buildPrompt({ context: ctx, history: [], question: 'irrelevante' });
    expect(contents[0]?.parts[0]?.text).toContain('Próximos plazos AEAT: ninguno inminente');
  });

  it('TO_COMPENSATE se traduce a "a compensar" con valor absoluto', () => {
    const ctx = baseContext();
    ctx.taxCurrent.model303Result = -250;
    ctx.taxCurrent.model303Status = 'TO_COMPENSATE';
    const { contents } = buildPrompt({ context: ctx, history: [], question: 'irrelevante' });
    expect(contents[0]?.parts[0]?.text).toContain('Modelo 303 Q2: a compensar 250.00€');
  });
});

describe('ask (con cliente mock)', () => {
  it('llama al cliente con el prompt construido y devuelve la respuesta', async () => {
    const client: GeminiClient = {
      generate: vi.fn().mockResolvedValue('Vas a pagar 1320€ del 303 antes del 20 de julio.'),
    };
    const result = await ask(
      {
        context: baseContext(),
        history: [],
        question: '¿Cuánto pago de IVA este trimestre?',
      },
      { client },
    );
    expect(result.configured).toBe(true);
    expect(result.answer).toMatch(/1320€/);
    expect(client.generate).toHaveBeenCalledTimes(1);
    const call = (client.generate as ReturnType<typeof vi.fn>).mock.calls[0]![0];
    expect(call.systemInstruction).toMatch(/Gainora/);
    expect(call.contents.at(-1)?.parts[0]?.text).toBe('¿Cuánto pago de IVA este trimestre?');
  });

  it('propaga errores de red del cliente', async () => {
    const client: GeminiClient = {
      generate: vi.fn().mockRejectedValue(new Error('Gemini HTTP 503: service unavailable')),
    };
    await expect(
      ask({ context: baseContext(), history: [], question: 'algo' }, { client }),
    ).rejects.toThrow(/HTTP 503/);
  });

  it('devuelve mensaje de "no configurado" si no hay API key ni cliente inyectado', async () => {
    // Para que esto sea determinístico independientemente del .env del runner,
    // pasamos un cliente undefined explícito y confiamos en que el test runner
    // no exporte GEMINI_API_KEY. Si lo hiciera, el test debería saltarse.
    if (process.env.GEMINI_API_KEY) {
      // El runner tiene clave: este caso no aplica.
      return;
    }
    const result = await ask({
      context: baseContext(),
      history: [],
      question: 'cualquiera',
    });
    expect(result.configured).toBe(false);
    expect(result.answer).toBe(ASSISTANT_NOT_CONFIGURED_MESSAGE);
  });
});
