// ============================================================================
// snapExpense.ts — Captura de gasto por foto (Snap-Gasto, M0.2)
// ============================================================================
// Diego: "única SaaS española de facturación con captura IA en plan base".
// Pleo/Dext lo cobran +15€/mes; nosotros lo incluimos en Pro 19,90€.
//
// REGLA CRÍTICA (Marcus + Verifactu): el usuario SIEMPRE revisa antes de
// confirmar. La IA pre-rellena los campos, NO decide. Si la cifra es
// borrosa o ambigua, devolvemos confidence:'low' y el formulario se abre
// con aviso al usuario.
//
// REGLA LEGAL: sólo digitaliza facturas RECIBIDAS (gastos de proveedores).
// Las facturas EMITIDAS están reguladas por RD 1007/2023 (Verifactu) y
// no se pueden "regenerar" a posteriori desde una foto — tienen que
// haber salido del software emisor con cadena de hash.
// ============================================================================

import { env } from '../config/env.js';

export interface SnapExpenseExtraction {
  /** Importe BRUTO de la factura (con IVA), si se ve en la foto. */
  totalGross: number | null;
  /** Importe neto (sin IVA), si está explícito en la foto. */
  totalNet: number | null;
  /** Tipo de IVA observado: 21, 10, 4, 0. Null si no se ve claro. */
  vatRate: number | null;
  /** Fecha de emisión (formato YYYY-MM-DD). Null si no se ve. */
  date: string | null;
  /** Nombre del proveedor (razón social o comercial). */
  supplier: string | null;
  /** NIF/CIF del proveedor, si aparece. */
  supplierTaxId: string | null;
  /** Descripción corta del gasto (1-6 palabras). */
  description: string | null;
  /** Categoría sugerida (Materiales, Software, Combustible, etc.). */
  suggestedCategory: string | null;
  /** Confianza global. 'low' obliga a revisión visible. */
  confidence: 'high' | 'medium' | 'low';
  /** Notas de la IA para el usuario en castellano humano (ej: "la cifra
   *  total está borrosa en la foto, verifica antes de guardar"). */
  notes: string;
}

export interface VisionInput {
  /** Imagen en base64 (sin el prefijo data:). */
  imageBase64: string;
  /** MIME del archivo (image/jpeg, image/png, image/webp). */
  mimeType: string;
}

export const SNAP_EXPENSE_SYSTEM_PROMPT = `Eres un asistente de digitalización de facturas y tickets recibidos por un autónomo español.

Recibirás una foto de una FACTURA o TICKET RECIBIDO de un proveedor. Tu trabajo es extraer los campos con la mayor precisión posible y devolverlos en JSON estricto.

CAMPOS A EXTRAER (cuando son visibles):
- totalGross: importe total CON IVA (lo que el autónomo pagó). Número con punto decimal.
- totalNet: base imponible (sin IVA). Número.
- vatRate: tipo de IVA aplicado. Sólo: 21, 10, 4, o 0. Si hay varios tipos, el principal.
- date: fecha de emisión. Formato YYYY-MM-DD.
- supplier: nombre o razón social del emisor.
- supplierTaxId: NIF/CIF del emisor.
- description: 3-6 palabras describiendo el gasto.
- suggestedCategory: una categoría española (Materiales, Software, Combustible, Suministros, Servicios profesionales, Hostelería, Comunicaciones, etc.).
- confidence: 'high' si todo se ve claro, 'medium' si hay ambigüedad menor, 'low' si la imagen está borrosa o falta información clave.
- notes: nota corta en castellano para el usuario. Si confidence es 'low', explica qué hay que verificar.

REGLAS INVIOLABLES:
1. Si NO ves un campo claramente, devuélvelo como null. NUNCA lo inventes.
2. Si la imagen NO es una factura/ticket, devuelve TODOS los campos null y confidence 'low' con la nota "La imagen no parece una factura."
3. La salida es EXCLUSIVAMENTE JSON válido sin texto adicional, sin markdown, sin \`\`\`.
4. El JSON debe poder parsearse directamente con JSON.parse.

Ejemplo de salida:
{"totalGross":127.05,"totalNet":105.00,"vatRate":21,"date":"2026-05-22","supplier":"Material Pro SL","supplierTaxId":"B12345678","description":"Pintura y rodillos","suggestedCategory":"Materiales","confidence":"high","notes":""}`;

export interface VisionClient {
  /** Devuelve la respuesta cruda del modelo (debería ser JSON). */
  generate(args: {
    systemInstruction: string;
    image: VisionInput;
    userText: string;
  }): Promise<string>;
}

export function createGeminiVisionClient(apiKey: string): VisionClient {
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
  return {
    async generate({ systemInstruction, image, userText }) {
      const r = await fetch(`${url}?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: systemInstruction }] },
          contents: [
            {
              role: 'user',
              parts: [
                { text: userText },
                {
                  inline_data: {
                    mime_type: image.mimeType,
                    data: image.imageBase64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 600,
            responseMimeType: 'application/json',
          },
        }),
      });
      if (!r.ok) {
        const body = await r.text();
        throw new Error(`Gemini Vision HTTP ${r.status}: ${body.slice(0, 200)}`);
      }
      const data = (await r.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) throw new Error('Respuesta vacía del modelo de visión');
      return text.trim();
    },
  };
}

/**
 * Parsea la respuesta del modelo a la estructura tipada `SnapExpenseExtraction`.
 * Cualquier campo desconocido se ignora. Cualquier campo mal formado se
 * marca null (no se lanza error — el usuario revisará igualmente).
 *
 * El modelo a veces "envuelve" el JSON en bloques de markdown a pesar de
 * la regla del prompt — toleramos esa pleitesía y limpiamos antes de parsear.
 */
export function parseExtraction(raw: string): SnapExpenseExtraction {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let obj: Record<string, unknown> = {};
  try {
    obj = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    return makeEmptyExtraction(
      'No pude entender la respuesta del modelo. Inténtalo con otra foto más clara.',
    );
  }

  const num = (v: unknown): number | null => {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string') {
      const n = parseFloat(v.replace(',', '.'));
      return Number.isFinite(n) ? n : null;
    }
    return null;
  };

  const str = (v: unknown): string | null => {
    if (typeof v === 'string' && v.trim().length > 0) return v.trim();
    return null;
  };

  const vatRateRaw = num(obj.vatRate);
  const vatRate = vatRateRaw !== null && [0, 4, 10, 21].includes(vatRateRaw) ? vatRateRaw : null;

  const dateRaw = str(obj.date);
  const date = dateRaw && /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : null;

  const confRaw = str(obj.confidence)?.toLowerCase();
  const confidence: SnapExpenseExtraction['confidence'] =
    confRaw === 'high' || confRaw === 'medium' || confRaw === 'low' ? confRaw : 'low';

  return {
    totalGross: num(obj.totalGross),
    totalNet: num(obj.totalNet),
    vatRate,
    date,
    supplier: str(obj.supplier),
    supplierTaxId: str(obj.supplierTaxId),
    description: str(obj.description),
    suggestedCategory: str(obj.suggestedCategory),
    confidence,
    notes: str(obj.notes) ?? '',
  };
}

function makeEmptyExtraction(notes: string): SnapExpenseExtraction {
  return {
    totalGross: null,
    totalNet: null,
    vatRate: null,
    date: null,
    supplier: null,
    supplierTaxId: null,
    description: null,
    suggestedCategory: null,
    confidence: 'low',
    notes,
  };
}

export const SNAP_NOT_CONFIGURED: SnapExpenseExtraction = {
  totalGross: null,
  totalNet: null,
  vatRate: null,
  date: null,
  supplier: null,
  supplierTaxId: null,
  description: null,
  suggestedCategory: null,
  confidence: 'low',
  notes:
    'Snap-Gasto necesita una clave de Gemini Vision configurada. Pídeselo al administrador del servidor o introduce los datos a mano.',
};

export async function extractExpenseFromImage(
  image: VisionInput,
  deps: { client?: VisionClient } = {},
): Promise<{ extraction: SnapExpenseExtraction; configured: boolean }> {
  const apiKey = env.GEMINI_API_KEY;
  if (!deps.client && !apiKey) {
    return { extraction: SNAP_NOT_CONFIGURED, configured: false };
  }
  const client = deps.client ?? createGeminiVisionClient(apiKey!);
  const raw = await client.generate({
    systemInstruction: SNAP_EXPENSE_SYSTEM_PROMPT,
    image,
    userText:
      'Analiza esta imagen como una factura/ticket recibido y devuelve el JSON con los campos pedidos.',
  });
  return { extraction: parseExtraction(raw), configured: true };
}
