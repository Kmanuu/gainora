// ============================================================================
// responseParser.ts — Parsea la respuesta SOAP de Verifactu (sin libs XML)
// ============================================================================
// PLAN_MARATON ola 3.2 — la AEAT devuelve un SOAP envelope con
// <RespuestaRegFactuSistemaFacturacion> conteniendo:
//   · EstadoEnvio: Correcto / Incorrecto / ParcialmenteCorrecto
//   · CSV: código seguro de verificación (string que el usuario puede usar
//     para validar en sede AEAT)
//   · RespuestaLinea[]: estado por factura
//
// Para evitar añadir una dep XML (fast-xml-parser, xml2js), usamos regex
// minimales — la estructura es muy estable y publicada en el WSDL.
// Si en el futuro se quiere robustez, migrar a fast-xml-parser.
// ============================================================================

export type SubmissionStatusGlobal =
  | 'Correcto'
  | 'Incorrecto'
  | 'ParcialmenteCorrecto'
  | 'Desconocido';

export type LineStatus = 'Aceptado' | 'AceptadoConErrores' | 'Incorrecto';

export interface LineResult {
  /** Serie + número de la factura */
  numSerieFactura: string;
  estado: LineStatus;
  /** Código de error AEAT si Incorrecto */
  codigoError?: string;
  /** Descripción humana del error */
  descripcionError?: string;
}

export interface SubmissionResponse {
  estadoEnvio: SubmissionStatusGlobal;
  /** Código Seguro de Verificación — null si rechazo total */
  csv: string | null;
  /** Timestamp de procesamiento por la AEAT (ISO 8601) */
  procesadoEn: string | null;
  lines: LineResult[];
  /** XML original para auditoría */
  rawXml: string;
}

export class ResponseParseError extends Error {}

function extractFirst(xml: string, tag: string): string | null {
  // Acepta prefijos opcionales (tns:, sum:, sum1:) y atributos.
  const re = new RegExp(`<(?:[a-zA-Z0-9]+:)?${tag}[^>]*>([^<]*)<`, 'i');
  const m = xml.match(re);
  return m ? m[1]!.trim() : null;
}

function extractAll(xml: string, tag: string): string[] {
  const re = new RegExp(
    `<(?:[a-zA-Z0-9]+:)?${tag}[^>]*>([\\s\\S]*?)</(?:[a-zA-Z0-9]+:)?${tag}>`,
    'gi',
  );
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    out.push(m[1]!);
  }
  return out;
}

function parseLineStatus(raw: string | null): LineStatus {
  if (raw === 'Aceptado' || raw === 'AceptadoConErrores' || raw === 'Incorrecto') {
    return raw;
  }
  return 'Incorrecto';
}

function parseGlobalStatus(raw: string | null): SubmissionStatusGlobal {
  if (raw === 'Correcto' || raw === 'Incorrecto' || raw === 'ParcialmenteCorrecto') {
    return raw;
  }
  return 'Desconocido';
}

export function parseResponse(xml: string): SubmissionResponse {
  if (!xml || !xml.includes('Envelope')) {
    throw new ResponseParseError('Respuesta no contiene SOAP envelope');
  }

  const estadoEnvio = parseGlobalStatus(extractFirst(xml, 'EstadoEnvio'));
  const csv = extractFirst(xml, 'CSV');
  const procesadoEn = extractFirst(xml, 'TimestampPresentacion');

  const lineBlocks = extractAll(xml, 'RespuestaLinea');
  const lines: LineResult[] = lineBlocks.map((block) => {
    const numSerieFactura = extractFirst(block, 'NumSerieFactura') ?? '';
    const estado = parseLineStatus(extractFirst(block, 'EstadoRegistro'));
    const codigoError = extractFirst(block, 'CodigoErrorRegistro') ?? undefined;
    const descripcionError = extractFirst(block, 'DescripcionErrorRegistro') ?? undefined;
    return {
      numSerieFactura,
      estado,
      ...(codigoError && { codigoError }),
      ...(descripcionError && { descripcionError }),
    };
  });

  return {
    estadoEnvio,
    csv,
    procesadoEn,
    lines,
    rawXml: xml,
  };
}
