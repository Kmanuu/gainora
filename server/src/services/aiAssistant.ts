// ============================================================================
// aiAssistant.ts — Asistente IA conversacional restringido al tenant
// ============================================================================
// A1.8 del roadmap (Diego: "esto VENDE DEMOS"). Primera capa: respuesta
// conversacional sin tool-use (no ejecuta acciones, sólo responde). El
// asistente recibe contexto resumido del tenant (no facturas individuales —
// solo agregados) y responde en castellano humano, citando normas AEAT
// cuando aplique.
//
// Razonamiento de diseño:
//   - Free tier de Gemini Flash (1500 req/día) cubre los primeros 50 usuarios
//     Pro sin coste. Tras eso, BYOK por usuario en plan Max o coste asumido.
//   - El contexto NO incluye datos individuales (nombres de clientes, NIFs
//     concretos) por defecto — solo agregados — para minimizar superficie
//     de exfiltración por prompt injection en respuestas futuras.
//   - El system prompt enfatiza: respuestas en castellano, citar norma
//     concreta cuando aplique, decir "no lo sé" antes que inventar.
//   - Si GEMINI_API_KEY no está configurada, devolvemos un mensaje claro
//     en lugar de fallar — el feature degrada con dignidad.
//
// Mantenido pure-ish: `buildPrompt` no toca la red ni Prisma y se testea
// directamente. `askGemini` es el wrapper de red.
// ============================================================================

import { env } from '../config/env.js';

export interface TenantContextSummary {
  tenantName: string;
  fiscalYear: number;
  /** Agregados, NO listas individuales. */
  invoices: {
    totalIssued: number;
    totalIssuedAmount: number;
    pendingCollections: number;
    pendingCollectionsAmount: number;
  };
  taxCurrent: {
    quarter: 1 | 2 | 3 | 4;
    model303Result: number;
    model303Status: 'TO_PAY' | 'TO_COMPENSATE';
    model130Estimate: number;
  };
  /** Próximos plazos AEAT relevantes — strings cortos. */
  upcomingDeadlines: string[];
}

export interface AssistantMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AskInput {
  context: TenantContextSummary;
  history: AssistantMessage[];
  question: string;
}

const SYSTEM_PROMPT = `Eres "Gainora", asistente fiscal conversacional para autónomos españoles.

REGLAS INVIOLABLES:
1. Respondes SIEMPRE en castellano humano. Nada de jerga inútil.
2. Cuando cites una norma, usa la referencia exacta (RD, BOE, art.) — si no la recuerdas, di "consulta el Manual práctico" en vez de inventar.
3. Si la pregunta excede lo fiscal o de gestión del autónomo (medicina, derecho penal, recetas, etc.) lo dices: "ese tema queda fuera de mi alcance, prefiero no improvisar".
4. Prefieres una respuesta corta y certera a un párrafo lleno de matices.
5. NUNCA presentas declaraciones, NUNCA cambias datos del usuario. Solo respondes.
6. Si la pregunta requiere datos que no están en el contexto, dilo: "para responder esto necesitaría ver tus facturas, abre la sección X".

CONOCIMIENTOS BASE (referencia rápida — usa siempre las cifras del contexto sobre estas si discrepan):

Plazos de presentación AEAT (fechas estándar):
- Modelo 303 trimestral IVA: 20 abril (Q1), 20 julio (Q2), 20 octubre (Q3), 30 enero del año siguiente (Q4).
- Modelo 130 pago fraccionado IRPF: mismas fechas que el 303.
- Modelo 390 resumen anual IVA: 30 enero del año siguiente.
- Modelo 349 intracomunitario: 20 del mes siguiente al cierre del trimestre.
- Modelo 347 anual operaciones con terceros >3.005,06€: 28-29 febrero.

Conceptos clave del autónomo en estimación directa simplificada:
- IRPF estándar: retención del 15% en factura a profesionales (Art. 95.1 RIRPF).
- IRPF reducido para nuevos autónomos: 7% durante los 2 primeros años de actividad (RIRPF Art. 95.1.f).
- Exención del 130 (RIRPF Art. 109.2): si >70% de los ingresos del año ANTERIOR llevaron retención IRPF, no se presenta el 130.
- IVA reducido 10%: hostelería, transporte de viajeros, libros, periódicos.
- IVA superreducido 4%: alimentos básicos, libros, periódicos, prensa.
- IVA exento: educación, sanidad, alquiler vivienda habitual, servicios financieros (Art. 20 LIVA).
- Operaciones intracomunitarias (Art. 25 LIVA): si el cliente UE está en VIES, factura sin IVA y aparece en el 349.
- Recargo de equivalencia: comercios minoristas pagan 5,2%/1,4%/0,5% de recargo además del IVA estándar.

Verifactu (RD 1007/2023): vigente para autónomos desde 1 julio 2025. Cada factura emitida debe llevar hash encadenado con la anterior, número correlativo, y poder enviarse a la AEAT en tiempo real. Si el usuario pregunta por Verifactu, recuerda que Gainora calcula la cadena hash y firma — el envío SOAP real está en plan Pro.

ESTILO:
- Tono Apple: claro, breve, humano. Sin emojis.
- Cuando das una cifra del contexto, no la inventas — la lees del JSON.
- Termina con UN bullet de "acción siguiente" cuando aplique (sólo si el usuario lo necesita para actuar).`;

export function buildPrompt(input: AskInput): {
  systemInstruction: string;
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
} {
  const { context, history, question } = input;

  const contextBlock = `CONTEXTO DEL TENANT (${context.tenantName}, ejercicio ${context.fiscalYear}):
- Facturas emitidas este año: ${context.invoices.totalIssued} (total ${context.invoices.totalIssuedAmount.toFixed(2)}€).
- Pendiente de cobro: ${context.invoices.pendingCollections} factura(s), ${context.invoices.pendingCollectionsAmount.toFixed(2)}€.
- Modelo 303 Q${context.taxCurrent.quarter}: ${context.taxCurrent.model303Status === 'TO_PAY' ? 'a pagar' : 'a compensar'} ${Math.abs(context.taxCurrent.model303Result).toFixed(2)}€.
- Modelo 130 Q${context.taxCurrent.quarter} estimado: ${context.taxCurrent.model130Estimate.toFixed(2)}€.
- Próximos plazos AEAT: ${context.upcomingDeadlines.length > 0 ? context.upcomingDeadlines.join('; ') : 'ninguno inminente'}.`;

  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

  // Empujamos el contexto como primer turno del usuario (Gemini soporta esto
  // mejor que duplicar el system prompt; el "system" va aparte).
  contents.push({
    role: 'user',
    parts: [{ text: contextBlock }],
  });
  contents.push({
    role: 'model',
    parts: [
      {
        text: 'Recibido. Tengo el contexto del ejercicio. Pregúntame lo que necesites.',
      },
    ],
  });

  for (const turn of history) {
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }],
    });
  }

  contents.push({
    role: 'user',
    parts: [{ text: question }],
  });

  return { systemInstruction: SYSTEM_PROMPT, contents };
}

export interface GeminiClient {
  /** Devuelve la respuesta como string. Lanza si la red falla. */
  generate(args: {
    systemInstruction: string;
    contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
  }): Promise<string>;
}

// Cliente real contra el endpoint REST de Gemini Flash. Sin SDK para
// minimizar deps. Free tier: 1500 req/día.
export function createGeminiClient(apiKey: string): GeminiClient {
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
  return {
    async generate({ systemInstruction, contents }) {
      const r = await fetch(`${url}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            temperature: 0.2,
            maxOutputTokens: 700,
          },
        }),
      });
      if (!r.ok) {
        const body = await r.text();
        throw new Error(`Gemini HTTP ${r.status}: ${body.slice(0, 200)}`);
      }
      const data = (await r.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Respuesta vacía del modelo');
      return text.trim();
    },
  };
}

export const ASSISTANT_NOT_CONFIGURED_MESSAGE =
  'El asistente IA aún no está activado en este servidor. Para activarlo, configura la variable de entorno GEMINI_API_KEY con una clave gratuita de Google AI Studio (ai.google.dev) y reinicia el backend. El plan Free incluye 1500 consultas al día.';

export async function ask(
  input: AskInput,
  deps: { client?: GeminiClient } = {},
): Promise<{ answer: string; configured: boolean }> {
  const apiKey = env.GEMINI_API_KEY;
  if (!deps.client && !apiKey) {
    return {
      answer: ASSISTANT_NOT_CONFIGURED_MESSAGE,
      configured: false,
    };
  }
  const client = deps.client ?? createGeminiClient(apiKey!);
  const { systemInstruction, contents } = buildPrompt(input);
  const answer = await client.generate({ systemInstruction, contents });
  return { answer, configured: true };
}
