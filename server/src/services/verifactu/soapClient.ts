// ============================================================================
// soapClient.ts — Envío SOAP al endpoint Verifactu (real o mock)
// ============================================================================
// PLAN_MARATON ola 3.1 — usa `fetch` nativo en vez de node-soap para
// minimizar dependencias. La AEAT acepta SOAP 1.1 sobre HTTPS POST.
//
// La URL se inyecta para permitir:
//   · Mock local (http://localhost:9999/aeat-mock) — tests + dev.
//   · Sede homologación (prewww1.aeat.es/...) — pre-produccion.
//   · Sede producción (www1.aeat.es/...) — cuando Manuel suba el certificado.
//
// El cliente NO firma el XML — la firma con cert FNMT se aplica desde una
// capa superior (signService.ts cuando llegue ese trabajo). Aquí asumimos
// que `xmlPayload` viene listo para enviar.
// ============================================================================

import { parseResponse, type SubmissionResponse } from './responseParser.js';

export type SubmissionStatus = 'PENDIENTE' | 'VALIDADA' | 'RECHAZADA';

export interface SoapClientOptions {
  endpoint: string;
  /** Timeout en ms — por defecto 30s (la AEAT puede tardar) */
  timeoutMs?: number;
  /** SOAPAction header — opcional, AEAT lo permite vacío */
  soapAction?: string;
}

export class SoapTransportError extends Error {
  constructor(
    public statusCode: number | null,
    message: string,
  ) {
    super(message);
  }
}

/**
 * Envía un SOAP envelope al endpoint Verifactu y devuelve la respuesta
 * parseada. NO hace retry — eso es responsabilidad del orquestador
 * (submissionService).
 *
 * Lanza SoapTransportError si la respuesta HTTP no es 2xx.
 */
export async function sendSoap(
  xmlPayload: string,
  options: SoapClientOptions,
  fetchImpl: typeof fetch = fetch,
): Promise<SubmissionResponse> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 30000);

  try {
    const res = await fetchImpl(options.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        SOAPAction: options.soapAction ?? '',
      },
      body: xmlPayload,
      signal: controller.signal,
    });

    const body = await res.text();

    if (!res.ok) {
      throw new SoapTransportError(
        res.status,
        `AEAT respondió ${res.status}: ${body.slice(0, 500)}`,
      );
    }

    return parseResponse(body);
  } catch (err) {
    if (err instanceof SoapTransportError) throw err;
    if ((err as Error).name === 'AbortError') {
      throw new SoapTransportError(
        null,
        `Timeout esperando AEAT tras ${options.timeoutMs ?? 30000}ms`,
      );
    }
    throw new SoapTransportError(null, (err as Error).message);
  } finally {
    clearTimeout(timeout);
  }
}
