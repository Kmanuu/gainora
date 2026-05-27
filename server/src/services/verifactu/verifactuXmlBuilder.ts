// ============================================================================
// verifactuXmlBuilder.ts — Construcción del XML RegistroAlta para AEAT
// ============================================================================
// Formato simplificado según especificación oficial Verifactu (BOE RD
// 1007/2023 + Orden HFP/1177/2024). Estructura esperada por la AEAT en el
// envío SOAP:
//
//   <sum:RegistroFactura>
//     <sum1:IDFactura>
//       <sum1:IDEmisorFactura>NIF</sum1:IDEmisorFactura>
//       <sum1:NumSerieFactura>A-2026-0001</sum1:NumSerieFactura>
//       <sum1:FechaExpedicionFactura>27-05-2026</sum1:FechaExpedicionFactura>
//     </sum1:IDFactura>
//     ...
//   </sum:RegistroFactura>
//
// Esta función es PURA — sólo genera el XML del registro. La firma XAdES
// y el envoltorio SOAP los aplica verifactuClient.
//
// LIMITACIÓN CONOCIDA: el formato real AEAT tiene más campos (TipoFactura,
// TipoRectificativa, ImporteRectificacion…). Aquí cubrimos el caso base
// "factura simple emitida". Iteramos cuando el certificado FNMT esté
// disponible y podamos probar contra entorno PRE.
// ============================================================================

import { GENESIS_HASH } from '../invoiceHash.js';

export interface VerifactuRegistroInput {
  emitter: {
    taxId: string; // sin guiones, mayúsculas
    name: string;
  };
  receiver: {
    taxId: string | null; // null = consumidor final
    name: string;
    countryCode?: string; // 'ES' default
  };
  invoice: {
    seriesCode: string;
    number: number;
    issueDate: string; // YYYY-MM-DD
    description: string; // máx 500 chars
    invoiceType: 'F1' | 'F2' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5'; // F1=ordinaria
    /// Tramos de IVA aplicados a la factura. Una factura puede tener varios
    /// (ej. línea al 21% + línea al 10%).
    vatBreakdown: ReadonlyArray<{
      taxRate: number; // 0, 4, 10, 21
      taxableBase: number; // céntimos o euros — usaremos euros con 2 decimales
      taxAmount: number;
    }>;
    totalAmount: number; // total factura con IVA
  };
  chain: {
    previousHash: string; // GENESIS_HASH si es la primera
    currentHash: string;
  };
  /// Timestamp de generación del registro (no del XML SOAP final).
  generatedAt: Date;
}

export interface VerifactuRegistroXml {
  xml: string;
  registroId: string; // string único: tenant + serie + número
}

/// Formato fecha esperado por AEAT: DD-MM-YYYY (con guiones).
export function formatAeatDate(iso: string): string {
  // iso = YYYY-MM-DD
  const [year, month, day] = iso.split('-');
  if (!year || !month || !day) {
    throw new Error(`Fecha inválida: ${iso} (se esperaba YYYY-MM-DD)`);
  }
  return `${day}-${month}-${year}`;
}

/// Escapa caracteres XML obligatorios.
export function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/// Formatea importe a 2 decimales con punto separador (formato AEAT).
export function formatAmount(n: number): string {
  return (Math.round(n * 100) / 100).toFixed(2);
}

export function buildVerifactuRegistroXml(input: VerifactuRegistroInput): VerifactuRegistroXml {
  const e = escapeXml;
  const i = input.invoice;
  const seriesNumber = `${i.seriesCode}-${String(i.number).padStart(6, '0')}`;
  const registroId = `${input.emitter.taxId}|${seriesNumber}|${i.issueDate}`;

  const vatLines = i.vatBreakdown
    .map(
      (t) => `      <sum1:DetalleDesglose>
        <sum1:Impuesto>01</sum1:Impuesto>
        <sum1:ClaveRegimen>01</sum1:ClaveRegimen>
        <sum1:CalificacionOperacion>S1</sum1:CalificacionOperacion>
        <sum1:TipoImpositivo>${formatAmount(t.taxRate)}</sum1:TipoImpositivo>
        <sum1:BaseImponibleOimporteNoSujeto>${formatAmount(t.taxableBase)}</sum1:BaseImponibleOimporteNoSujeto>
        <sum1:CuotaRepercutida>${formatAmount(t.taxAmount)}</sum1:CuotaRepercutida>
      </sum1:DetalleDesglose>`,
    )
    .join('\n');

  const isFirst = input.chain.previousHash === GENESIS_HASH;
  const encadenamiento = isFirst
    ? `    <sum1:Encadenamiento>
      <sum1:PrimerRegistro>S</sum1:PrimerRegistro>
    </sum1:Encadenamiento>`
    : `    <sum1:Encadenamiento>
      <sum1:RegistroAnterior>
        <sum1:Huella>${input.chain.previousHash}</sum1:Huella>
      </sum1:RegistroAnterior>
    </sum1:Encadenamiento>`;

  const counterparty = input.receiver.taxId
    ? `    <sum1:Destinatarios>
      <sum1:IDDestinatario>
        <sum1:NombreRazon>${e(input.receiver.name)}</sum1:NombreRazon>
        <sum1:NIF>${e(input.receiver.taxId)}</sum1:NIF>
      </sum1:IDDestinatario>
    </sum1:Destinatarios>`
    : ''; // factura simplificada sin destinatario

  const xml = `<sum:RegistroFactura xmlns:sum="https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroLR.xsd" xmlns:sum1="https://www2.agenciatributaria.gob.es/static_files/common/internet/dep/aplicaciones/es/aeat/tike/cont/ws/SuministroInformacion.xsd">
  <sum:RegistroAlta>
    <sum1:IDVersion>1.0</sum1:IDVersion>
    <sum1:IDFactura>
      <sum1:IDEmisorFactura>${e(input.emitter.taxId)}</sum1:IDEmisorFactura>
      <sum1:NumSerieFactura>${e(seriesNumber)}</sum1:NumSerieFactura>
      <sum1:FechaExpedicionFactura>${formatAeatDate(i.issueDate)}</sum1:FechaExpedicionFactura>
    </sum1:IDFactura>
    <sum1:NombreRazonEmisor>${e(input.emitter.name)}</sum1:NombreRazonEmisor>
    <sum1:TipoFactura>${e(i.invoiceType)}</sum1:TipoFactura>
    <sum1:DescripcionOperacion>${e(i.description.slice(0, 500))}</sum1:DescripcionOperacion>
${counterparty}
    <sum1:Desglose>
${vatLines}
    </sum1:Desglose>
    <sum1:CuotaTotal>${formatAmount(i.vatBreakdown.reduce((s, t) => s + t.taxAmount, 0))}</sum1:CuotaTotal>
    <sum1:ImporteTotal>${formatAmount(i.totalAmount)}</sum1:ImporteTotal>
${encadenamiento}
    <sum1:SistemaInformatico>
      <sum1:NombreRazon>Gainora</sum1:NombreRazon>
      <sum1:NIFDesarrollador>${e(input.emitter.taxId)}</sum1:NIFDesarrollador>
      <sum1:NombreSistemaInformatico>Gainora SaaS</sum1:NombreSistemaInformatico>
      <sum1:IdSistemaInformatico>01</sum1:IdSistemaInformatico>
      <sum1:Version>1.0</sum1:Version>
      <sum1:NumeroInstalacion>0001</sum1:NumeroInstalacion>
    </sum1:SistemaInformatico>
    <sum1:FechaHoraHusoGenRegistro>${input.generatedAt.toISOString()}</sum1:FechaHoraHusoGenRegistro>
    <sum1:TipoHuella>01</sum1:TipoHuella>
    <sum1:Huella>${input.chain.currentHash}</sum1:Huella>
  </sum:RegistroAlta>
</sum:RegistroFactura>`;

  return { xml, registroId };
}
