// ============================================================================
// verifactuPayload.ts — Generador del payload XML Verifactu (M0.1 primera capa)
// ============================================================================
// Elena Vargas: "RD 1007/2023 entra en vigor para autónomos en julio 2025.
// Sin envío SOAP real a sede AEAT, Gainora no es vendible post-julio 2025."
//
// Esta primera capa cubre:
//   - Generar el XML según el esquema de Sede AEAT (formato simplificado).
//   - Calcular la huella SHA-256 según el algoritmo encadenado del RD.
//   - Persistir todo en `verifactu_submissions` con estado PENDING.
//
// NO cubre todavía:
//   - Firma digital con certificado FNMT del autónomo.
//   - Envío SOAP real al WS de Sede AEAT.
//   - Gestión de respuestas (validada / rechazada / pendiente) en queue.
//
// Estas tres piezas son la "M0.1 completa" (Morado P0). Esta capa las
// prepara: una vez tengamos el certificado, el envío SOAP es ~200 líneas
// adicionales sin tocar el payload builder ya validado.
//
// Función pura, testeable sin Prisma ni red.
// ============================================================================

import { createHash } from 'node:crypto';

export type TipoFactura = 'F1' | 'F2' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5';

export interface VerifactuLinea {
  /** Base imponible del tramo en EUR. */
  baseImponible: number;
  /** Tipo de IVA aplicado: 0, 4, 10, 21. */
  tipoImpositivo: number;
  /** Cuota repercutida = baseImponible × tipoImpositivo / 100. */
  cuotaRepercutida: number;
}

export interface VerifactuInvoiceInput {
  /** NIF del emisor (autónomo). */
  emisorNif: string;
  /** Razón social o nombre del emisor. */
  emisorNombre: string;
  /** Identificador único de la factura. Ej: "A-2026-7". */
  numeroSerieFactura: string;
  /** ISO date YYYY-MM-DD. Se convierte a DD-MM-YYYY para el XML. */
  fechaExpedicion: string;
  /** Tipo del RD 1007/2023 Art. 8 (F1, F2, R1-R5). */
  tipoFactura: TipoFactura;
  descripcionOperacion: string;
  lineas: VerifactuLinea[];
  importeTotal: number;
  /** Si null/undefined, factura simplificada — no incluye <Destinatarios>. */
  destinatarioNif?: string | null;
  destinatarioNombre?: string | null;
  /** Hash de la factura ANTERIOR en la cadena. '0'×64 si es la primera. */
  previousHash: string;
}

export interface VerifactuPayloadResult {
  xml: string;
  /** SHA-256 del XML puro (sin huella ni encadenamiento aún). */
  hash: string;
  /** Huella actual de la cadena: SHA-256(hash + previousHash + timestamp). */
  currentHash: string;
}

export interface BuildOptions {
  /** Fecha de generación del registro (no la fecha de la factura).
   *  Default: now. Configurable para tests deterministas. */
  generatedAt?: Date;
}

function fmt(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2);
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isoToAeat(date: string): string {
  // 2026-05-22 → 22-05-2026 (formato del esquema AEAT)
  const [y, m, d] = date.split('-');
  return `${d}-${m}-${y}`;
}

function sha256Hex(s: string): string {
  return createHash('sha256').update(s, 'utf8').digest('hex');
}

export function buildVerifactuPayload(
  input: VerifactuInvoiceInput,
  options: BuildOptions = {},
): VerifactuPayloadResult {
  const cuotaTotal = input.lineas.reduce((sum, l) => sum + l.cuotaRepercutida, 0);
  const generatedAt = options.generatedAt ?? new Date();
  const fechaExpedicionAEAT = isoToAeat(input.fechaExpedicion);

  const lineasXml = input.lineas
    .map(
      (l) => `
    <DetalleDesglose>
      <TipoImpositivo>${fmt(l.tipoImpositivo)}</TipoImpositivo>
      <BaseImponibleOimporteNoSujeto>${fmt(l.baseImponible)}</BaseImponibleOimporteNoSujeto>
      <CuotaRepercutida>${fmt(l.cuotaRepercutida)}</CuotaRepercutida>
    </DetalleDesglose>`,
    )
    .join('');

  const destinatariosXml =
    input.destinatarioNif && input.destinatarioNombre
      ? `
  <Destinatarios>
    <IDDestinatario>
      <NombreRazon>${escapeXml(input.destinatarioNombre)}</NombreRazon>
      <NIF>${escapeXml(input.destinatarioNif)}</NIF>
    </IDDestinatario>
  </Destinatarios>`
      : '';

  // XML SIN huella ni encadenamiento (eso se calcula al final).
  // Mantener este formato estable: cualquier cambio invalida hashes existentes.
  const xmlSinHuella = `<RegistroAlta>
  <IDVersion>1.0</IDVersion>
  <IDFactura>
    <IDEmisorFactura>
      <NIF>${escapeXml(input.emisorNif)}</NIF>
      <NombreRazon>${escapeXml(input.emisorNombre)}</NombreRazon>
    </IDEmisorFactura>
    <NumSerieFactura>${escapeXml(input.numeroSerieFactura)}</NumSerieFactura>
    <FechaExpedicionFactura>${fechaExpedicionAEAT}</FechaExpedicionFactura>
  </IDFactura>
  <TipoFactura>${input.tipoFactura}</TipoFactura>
  <DescripcionOperacion>${escapeXml(input.descripcionOperacion)}</DescripcionOperacion>${destinatariosXml}
  <Desglose>${lineasXml}
  </Desglose>
  <CuotaTotal>${fmt(cuotaTotal)}</CuotaTotal>
  <ImporteTotal>${fmt(input.importeTotal)}</ImporteTotal>`;

  const hash = sha256Hex(xmlSinHuella);

  // Encadenamiento RD 1007/2023: la huella actual depende de la anterior.
  // Combinamos hash + previousHash + timestamp para que dos facturas idénticas
  // emitidas consecutivamente tengan huellas distintas.
  const timestampIso = generatedAt.toISOString();
  const currentHash = sha256Hex(hash + input.previousHash + timestampIso);

  const xmlFinal = `${xmlSinHuella}
  <Huella>${hash}</Huella>
  <Encadenamiento>
    <RegistroAnterior>${input.previousHash}</RegistroAnterior>
    <HuellaActual>${currentHash}</HuellaActual>
    <FechaHoraHusoGenRegistro>${timestampIso}</FechaHoraHusoGenRegistro>
  </Encadenamiento>
</RegistroAlta>`;

  return { xml: xmlFinal, hash, currentHash };
}
