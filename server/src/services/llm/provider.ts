// ============================================================================
// provider.ts — Adaptador Gemini Flash (free tier inicial, escalable a pago)
// ============================================================================
// API key en GEMINI_API_KEY del .env. Si falta, modo "mock" para no romper
// dev local. Stream y request/response síncronas.
// ============================================================================

import { GoogleGenAI } from '@google/genai';

const API_KEY = process.env.GEMINI_API_KEY ?? '';
const MODEL = 'gemini-2.5-flash';
const HAS_KEY = API_KEY.length > 10;

let _client: GoogleGenAI | null = null;
function client(): GoogleGenAI {
  if (!_client) {
    _client = new GoogleGenAI({ apiKey: API_KEY });
  }
  return _client;
}

export interface LlmMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface LlmCompletionInput {
  systemPrompt: string;
  messages: LlmMessage[];
  temperature?: number;
  maxOutputTokens?: number;
}

export interface LlmCompletionResult {
  text: string;
  /** Tokens estimados consumidos (input + output). */
  tokensIn: number;
  tokensOut: number;
  /** Modelo usado. */
  model: string;
  /** True si vino de mock (no hay API key). */
  isMock: boolean;
}

/**
 * Completa una conversación.
 * Si NO hay API key configurada, devuelve respuesta mock predeterminada
 * (útil en desarrollo local sin credenciales).
 */
export async function complete(input: LlmCompletionInput): Promise<LlmCompletionResult> {
  if (!HAS_KEY) {
    return {
      text: mockResponse(input.messages),
      tokensIn: 0,
      tokensOut: 0,
      model: 'mock',
      isMock: true,
    };
  }

  const contents = input.messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  try {
    const res = await client().models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: input.systemPrompt,
        temperature: input.temperature ?? 0.2,
        maxOutputTokens: input.maxOutputTokens ?? 800,
      },
    });

    const text = res.text ?? '';
    return {
      text,
      tokensIn: res.usageMetadata?.promptTokenCount ?? 0,
      tokensOut: res.usageMetadata?.candidatesTokenCount ?? 0,
      model: MODEL,
      isMock: false,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Gemini error: ${msg}`);
  }
}

/**
 * Stream de tokens.
 * Yielda chunks de texto a medida que llegan.
 */
export async function* completeStream(
  input: LlmCompletionInput,
): AsyncGenerator<string, void, unknown> {
  if (!HAS_KEY) {
    const mock = mockResponse(input.messages);
    for (const word of mock.split(' ')) {
      yield word + ' ';
      await new Promise((r) => setTimeout(r, 40));
    }
    return;
  }

  const contents = input.messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const stream = await client().models.generateContentStream({
    model: MODEL,
    contents,
    config: {
      systemInstruction: input.systemPrompt,
      temperature: input.temperature ?? 0.2,
      maxOutputTokens: input.maxOutputTokens ?? 800,
    },
  });

  for await (const chunk of stream) {
    const text = chunk.text;
    if (text) yield text;
  }
}

function mockResponse(messages: LlmMessage[]): string {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const q = (lastUser?.content ?? '').toLowerCase();

  // Modelo 303 / IVA trimestral
  if (/303|iva.*trimest|trimest.*iva/.test(q)) {
    return 'El Modelo 303 se liquida trimestralmente: 1T hasta el 20 de abril, 2T hasta el 20 de julio, 3T hasta el 20 de octubre y 4T hasta el 30 de enero. El resultado es la diferencia entre el IVA repercutido (tus ventas) y el IVA soportado (tus gastos). Si es negativo puedes compensarlo el siguiente trimestre o pedir devolución en el 4T. Ve a `/informes/303` para ver el cálculo exacto con tus datos.';
  }

  // Modelo 130 / IRPF
  if (/130|irpf.*pago|pago.*fraccionado|pago.*trimest/.test(q)) {
    return 'El Modelo 130 son los pagos fraccionados del IRPF — el 20% de tus ingresos menos gastos deducibles, menos las retenciones que ya te hayan practicado los clientes. Si más del 70% de tus ingresos llevan retención, puedes estar exento (Art. 109.2 RIRPF). El cálculo exacto está en `/informes/130`.';
  }

  // IVA general
  if (/\biva\b/.test(q)) {
    return 'Los tipos de IVA en España son: general 21% (servicios profesionales), reducido 10% (hostelería, transporte) y superreducido 4% (libros, medicamentos). Para clientes de la UE el IVA es 0% con NIF intracomunitario válido (Art. 25 LIVA) — verifica el NIF con VIES desde `/validar-nif`.';
  }

  // Facturas
  if (/factur|emitir|numer/.test(q)) {
    return 'Gainora numera tus facturas automáticamente y en orden correlativo cuando las emites — nunca cuando las guardas como borrador. Cada factura tiene su hash VeriFactu encadenado (RD 1007/2023). Para emitir ve a `/facturas`, pulsa el menú de la factura borrador y selecciona "Emitir". Una vez emitida, el número es inmutable.';
  }

  // Rectificativas
  if (/rectif|anular|correg|errat/.test(q)) {
    return 'Para corregir una factura ya emitida, anúlala desde su menú (botón "Anular") — se crea una rectificativa automáticamente. El motivo es importante: si fue un error tuyo (MATERIAL_ERROR) la rectificativa afecta al trimestre original; si es un descuento posterior o devolución, afecta al trimestre en que la emites. Más info en `/facturas`.';
  }

  // Cobros
  if (/cobro|pagar|venc|pendiente/.test(q)) {
    return 'Los cobros vencidos sin pagar afectan a tu cashflow y, si llevas criterio devengo, ya has declarado ese IVA aunque no hayas cobrado. Ve a `/cobros` para ver el estado de cada cobro — puedes registrar cobros parciales, y Gainora actualiza automáticamente el estado de la factura.';
  }

  // Clientes
  if (/cliente/.test(q)) {
    return 'En `/clientes` tienes tu cartera completa con el lifecycle de cada cliente (nuevo, activo, en riesgo, inactivo), el health score y alertas de inactividad. Si un cliente es de la UE, asegúrate de tener su NIF intracomunitario validado en VIES antes de emitir — si no, tendrás que aplicar IVA español.';
  }

  // IRPF retención
  if (/retenci|irpf|15%|7%/.test(q)) {
    return 'La retención estándar de IRPF para profesionales es el 15% (Art. 95.1 RIRPF). Los nuevos autónomos que no hayan ejercido en los 5 años anteriores pueden aplicar el 7% reducido durante el año de alta y los dos siguientes. El tipo configurado en tu cuenta aparece en `/ajustes`.';
  }

  // Gastos deducibles
  if (/gasto|deduci|desgrav/.test(q)) {
    return 'Los gastos deducibles para autónomos incluyen: cuotas de la Seguridad Social (100%), material de oficina, software, formación relacionada con la actividad. El teléfono se deduce al 50% si hay uso mixto. El vehículo solo si el uso es exclusivamente profesional (muy difícil de probar ante Hacienda). Registra tus gastos en `/gastos/fijos` y `/gastos/variables`.';
  }

  // Modelo 347
  if (/347|terceros|oper.*terc/.test(q)) {
    return 'El Modelo 347 hay que presentarlo en febrero: se declaran todos los clientes o proveedores con los que hayas operado más de 3.005,06 € en el año natural. Gainora lo genera automáticamente desde `/informes/347`.';
  }

  // Cashflow
  if (/cashflow|tesorera|liquidez/.test(q)) {
    return 'La proyección de cashflow a 30 días está en la franja superior del dashboard. Calcula el saldo esperado sumando los cobros pendientes proyectados y restando los gastos fijos recurrentes. Si ves riesgo de descubierto en rojo, el primer paso es activar los cobros vencidos en `/cobros`.';
  }

  // Declaración renta / modelo 100
  if (/100|renta|declaraci.*anual/.test(q)) {
    return 'El Modelo 100 (declaración de la renta) se presenta entre abril y junio. Los pagos fraccionados del 130 y las retenciones que te han practicado los clientes se descuentan de la cuota diferencial. La calculadora de estimación está en `/informes/100`.';
  }

  // VeriFactu
  if (/verifact|rd 1007|hash|qr.*factura/.test(q)) {
    return 'VeriFactu (RD 1007/2023) es el sistema de encadenamiento de facturas obligatorio. Gainora lo implementa automáticamente: cada factura emitida lleva un hash SHA-256 encadenado al anterior y un QR verificable. No tienes que hacer nada extra — cumplimiento automático desde que creas la primera factura.';
  }

  // Plazos / calendario
  if (/plazo|fecha.*(limit|venc|present)|calendario|cuándo/.test(q)) {
    return 'Los plazos principales para autónomos en estimación directa: 20 de abril (1T), 20 de julio (2T), 20 de octubre (3T), 30 de enero (4T del año anterior). Modelo 347 en febrero, Modelo 390 en enero, Modelo 100 entre abril y junio. El calendario completo está en `/informes/fiscal-calendar` — con alertas anticipadas.';
  }

  // Autónomo nuevo
  if (/nuevo.*autón|primer.*año|recién|inicio.*actividad/.test(q)) {
    return 'Si es tu primer año como autónomo: el IRPF reducido es el 7% (los dos primeros ejercicios completos). El IVA se declara desde el primer trimestre aunque no hayas facturado — si el resultado es 0 o negativo, el modelo sale a cero o a compensar. El primer paso es configurar tu NIF y tipo de IRPF en `/ajustes`.';
  }

  // Seguridad Social / cuotas
  if (/seg.*(social|soci)|cuota.*ss|cotiz/.test(q)) {
    return 'Las cuotas de Seguridad Social son 100% deducibles en el Modelo 130 (gastos del ejercicio). Con la nueva cuota por ingresos reales, el tramo más bajo es ~230 €/mes para ingresos netos menores a 670 €/mes. Gainora no gestiona las cuotas SS directamente, pero puedes registrarlas como gasto fijo mensual en `/gastos/fijos`.';
  }

  // Fallback
  return 'Soy GainoraAI en modo demo. Con una `GEMINI_API_KEY` real respondería usando los datos exactos de tu cuenta. Por ahora puedo orientarte: pregúntame sobre IVA, IRPF, facturas, cobros, gastos deducibles, VeriFactu o cualquier modelo fiscal (303, 130, 347, 100). También puedes explorar las 39 calculadoras en `/lab`.';
}

export function isConfigured(): boolean {
  return HAS_KEY;
}

export function getModelName(): string {
  return HAS_KEY ? MODEL : 'mock';
}
