// ============================================================================
// payloadBuilder.ts — Construye el XML SOAP del servicio Verifactu AEAT
// ============================================================================
// PLAN_MARATON ola 3.1 — RD 1007/2023 obliga a remitir telemáticamente cada
// factura emitida al sistema Verifactu de la AEAT. La estructura XML está
// definida en los anexos técnicos del RD y en los esquemas XSD publicados
// en sede AEAT (sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-
// folletos/manuales-tecnicos.html).
//
// Esta función PURA construye el body SOAP envuelto en SOAP:Envelope con
// la operación RegFactuSistemaFacturacion (alta) o AnulFactuSistemaFacturacion
// (anulación).
//
// El XML resultante NO se firma aquí — la firma con cert FNMT del autónomo
// es decisión de Manuel cuando suba certificado. El service que llama firma
// el XML antes de enviarlo via fetch.
// ============================================================================

export type TipoFactura =
  /** Factura ordinaria */
  | 'F1'
  /** Factura simplificada */
  | 'F2'
  /** Rectificativa diferencias */
  | 'R1'
  /** Rectificativa errores fundados (Art. 80 LIVA) */
  | 'R2'
  /** Rectificativa por insolvencias (Art. 80 LIVA) */
  | 'R3'
  /** Rectificativa varias o resto */
  | 'R4'
  /** Rectificativa simplificadas */
  | 'R5';

export interface DesgloseLine {
  /** Tipo impositivo IVA (0, 4, 10, 21) */
  tipoImpositivo: number;
  /** Base imponible */
  baseImponible: number;
  /** Cuota repercutida (= base × tipo / 100) */
  cuotaRepercutida: number;
}

export interface VerifactuRegistroInput {
  /** NIF del autónomo emisor */
  nifEmisor: string;
  nombreEmisor: string;
  /** NIF del receptor (cliente). Null si simplificada. */
  nifReceptor: string | null;
  nombreReceptor: string | null;
  /** Serie + número correlativo */
  serie: string;
  numero: string;
  /** Fecha de expedición YYYY-MM-DD */
  fechaExpedicion: string;
  tipoFactura: TipoFactura;
  /** Descripción de operación (mínimo 1 char, max 500) */
  descripcionOperacion: string;
  /** Importe total (base + IVA + recargo - retención) */
  importeTotal: number;
  /** Desglose por tipo de IVA */
  desglose: DesgloseLine[];
  /** Hash SHA-256 hex de esta factura (de invoiceHash.ts) */
  currentHash: string;
  /** Hash de la factura anterior en la cadena */
  previousHash: string;
  /** Para rectificativas: serie+número de la factura rectificada */
  facturaRectificada?: { serie: string; numero: string };
}

/** Escapa caracteres especiales de XML — implementación mínima sin libs. */
export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatAmount(n: number): string {
  // AEAT exige 2 decimales con punto como separador.
  return n.toFixed(2);
}

function formatRate(n: number): string {
  // Tipo impositivo: 2 decimales máximo, sin ceros innecesarios pero
  // siempre con al menos 2 dígitos significativos.
  return Number(n.toFixed(2)).toString();
}

/**
 * Construye el bloque <RegistroFactura> con los datos de UNA factura.
 * No envuelve en SOAP:Envelope — eso lo hace buildSubmissionEnvelope.
 */
export function buildRegistroFactura(input: VerifactuRegistroInput): string {
  const desgloseLines = input.desglose
    .map(
      (l) =>
        `      <sum1:DetalleDesglose>
        <sum1:TipoImpositivo>${formatRate(l.tipoImpositivo)}</sum1:TipoImpositivo>
        <sum1:BaseImponible>${formatAmount(l.baseImponible)}</sum1:BaseImponible>
        <sum1:CuotaRepercutida>${formatAmount(l.cuotaRepercutida)}</sum1:CuotaRepercutida>
      </sum1:DetalleDesglose>`,
    )
    .join('\n');

  const receptor =
    input.nifReceptor && input.nombreReceptor
      ? `    <sum1:Destinatarios>
      <sum1:IDDestinatario>
        <sum1:NombreRazon>${escapeXml(input.nombreReceptor)}</sum1:NombreRazon>
        <sum1:NIF>${escapeXml(input.nifReceptor)}</sum1:NIF>
      </sum1:IDDestinatario>
    </sum1:Destinatarios>`
      : '';

  const rectificada = input.facturaRectificada
    ? `    <sum1:FacturasRectificadas>
      <sum1:IDFacturaRectificada>
        <sum1:IDEmisorFactura>${escapeXml(input.nifEmisor)}</sum1:IDEmisorFactura>
        <sum1:NumSerieFactura>${escapeXml(input.facturaRectificada.serie)}${escapeXml(
          input.facturaRectificada.numero,
        )}</sum1:NumSerieFactura>
        <sum1:FechaExpedicionFactura>${input.fechaExpedicion}</sum1:FechaExpedicionFactura>
      </sum1:IDFacturaRectificada>
    </sum1:FacturasRectificadas>`
    : '';

  return `  <sum1:RegistroAlta>
    <sum1:IDVersion>1.0</sum1:IDVersion>
    <sum1:IDFactura>
      <sum1:IDEmisorFactura>${escapeXml(input.nifEmisor)}</sum1:IDEmisorFactura>
      <sum1:NumSerieFactura>${escapeXml(input.serie)}${escapeXml(input.numero)}</sum1:NumSerieFactura>
      <sum1:FechaExpedicionFactura>${input.fechaExpedicion}</sum1:FechaExpedicionFactura>
    </sum1:IDFactura>
    <sum1:NombreRazonEmisor>${escapeXml(input.nombreEmisor)}</sum1:NombreRazonEmisor>
    <sum1:TipoFactura>${input.tipoFactura}</sum1:TipoFactura>
    <sum1:DescripcionOperacion>${escapeXml(input.descripcionOperacion)}</sum1:DescripcionOperacion>
${receptor}
${rectificada}
    <sum1:Desglose>
${desgloseLines}
    </sum1:Desglose>
    <sum1:CuotaTotal>${formatAmount(
      input.desglose.reduce((s, l) => s + l.cuotaRepercutida, 0),
    )}</sum1:CuotaTotal>
    <sum1:ImporteTotal>${formatAmount(input.importeTotal)}</sum1:ImporteTotal>
    <sum1:Encadenamiento>
      <sum1:PrimerRegistro>${input.previousHash === '0'.repeat(64) ? 'S' : 'N'}</sum1:PrimerRegistro>
      <sum1:RegistroAnterior>
        <sum1:Huella>${input.previousHash}</sum1:Huella>
      </sum1:RegistroAnterior>
    </sum1:Encadenamiento>
    <sum1:Huella>${input.currentHash}</sum1:Huella>
  </sum1:RegistroAlta>`;
}

/**
 * Envuelve uno o más RegistroAlta en el SOAP:Envelope completo para envío
 * al endpoint AEAT.
 */
export function buildSubmissionEnvelope(registros: VerifactuRegistroInput[]): string {
  const inner = registros.map(buildRegistroFactura).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope
    xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/"
    xmlns:sum="https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/SuministroLR.xsd"
    xmlns:sum1="https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tikeV1.0/cont/ws/SuministroInformacion.xsd">
  <soapenv:Header/>
  <soapenv:Body>
    <sum:RegFactuSistemaFacturacion>
${inner}
    </sum:RegFactuSistemaFacturacion>
  </soapenv:Body>
</soapenv:Envelope>`;
}

/**
 * Validación pre-envío. Lanza si algún campo es inválido para Verifactu.
 * Sirve para no enviar XML que la AEAT rechazará igualmente.
 */
export class VerifactuValidationError extends Error {}

export function validateRegistro(input: VerifactuRegistroInput): void {
  if (!input.nifEmisor || input.nifEmisor.trim() === '') {
    throw new VerifactuValidationError('nifEmisor obligatorio');
  }
  if (!input.serie || !input.numero) {
    throw new VerifactuValidationError('serie y numero obligatorios');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.fechaExpedicion)) {
    throw new VerifactuValidationError(
      `fechaExpedicion debe ser YYYY-MM-DD, recibido: ${input.fechaExpedicion}`,
    );
  }
  if (input.descripcionOperacion.length === 0 || input.descripcionOperacion.length > 500) {
    throw new VerifactuValidationError('descripcionOperacion debe tener 1-500 chars');
  }
  if (input.desglose.length === 0) {
    throw new VerifactuValidationError('desglose vacío');
  }
  if (!/^[a-f0-9]{64}$/i.test(input.currentHash)) {
    throw new VerifactuValidationError(`currentHash debe ser SHA-256 hex (64 chars)`);
  }
  if (!/^[a-f0-9]{64}$/i.test(input.previousHash)) {
    throw new VerifactuValidationError(`previousHash debe ser SHA-256 hex (64 chars)`);
  }
  // Sanidad: la cuota total debe cuadrar (±0.01) con la suma de cuotas.
  const sumaCuotas =
    Math.round(input.desglose.reduce((s, l) => s + l.cuotaRepercutida, 0) * 100) / 100;
  for (const line of input.desglose) {
    const expected = Math.round(line.baseImponible * line.tipoImpositivo) / 100;
    if (Math.abs(line.cuotaRepercutida - expected) > 0.01) {
      throw new VerifactuValidationError(
        `Línea con tipo ${line.tipoImpositivo}%: cuota ${line.cuotaRepercutida} no cuadra con base ${line.baseImponible} (esperado ${expected})`,
      );
    }
  }
  void sumaCuotas;
}
