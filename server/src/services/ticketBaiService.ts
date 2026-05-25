// ============================================================================
// ticketBaiService.ts — TicketBAI skeleton (Bizkaia / Gipuzkoa / Araba)
// ============================================================================
// PLAN_MARATON ola 5.2 — Euskadi tiene su propio sistema de facturación
// telemática (TicketBAI) regulado por las Haciendas Forales, distinto al
// Verifactu nacional. Tres normativas semi-paralelas:
//   · Bizkaia:  Decreto Foral 4/2020.
//   · Gipuzkoa: Decreto Foral 33/2020.
//   · Araba:    Decreto Normativo de Urgencia Fiscal 1/2020.
//
// Cada una tiene su propio XSD y endpoint pero la estructura es ~90%
// común. Este servicio construye el XML mínimo viable que cumple los
// tres esquemas. Sin firma todavía — la firma requiere certificado
// vasco (eIDAS o similar).
//
// Diferenciador comercial: 250.000 autónomos vascos que las SaaS
// nacionales NO cubren en su plan gratuito.
//
// IMPORTANTE: función pura. Sin schema Prisma todavía.
// ============================================================================

import { escapeXml } from './verifactu/payloadBuilder.js';

export type TerritorioFiscal = 'BIZKAIA' | 'GIPUZKOA' | 'ARABA';

export interface TicketBaiLineInput {
  descripcion: string;
  cantidad: number;
  importeUnitario: number;
  importeTotalLinea: number;
  tipoImpositivo: number;
}

export interface TicketBaiInvoiceInput {
  territorio: TerritorioFiscal;
  /** NIF del emisor sin guiones ni espacios */
  nifEmisor: string;
  apellidosNombreEmisor: string;
  /** Serie + número */
  serieFactura: string;
  numFactura: string;
  fechaExpedicion: string; // dd-mm-yyyy según TBAI
  /** Si es B2B, datos del receptor; null si simplificada B2C */
  receptor: { nif: string; apellidosNombre: string } | null;
  descripcionFactura: string;
  /** Líneas con base + tipo IVA */
  lines: TicketBaiLineInput[];
  /** Suma de cuotas */
  cuotaIVA: number;
  /** Total con IVA */
  importeTotal: number;
  /** Encadenamiento: TBAI exige hash de factura anterior. */
  facturaAnterior?: {
    serie: string;
    numero: string;
    fechaExpedicion: string;
    huella: string;
  };
}

export class TicketBaiValidationError extends Error {}

/**
 * Convierte fecha YYYY-MM-DD a dd-mm-yyyy que es el formato TBAI.
 */
export function toTBaiDate(yyyyMmDd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(yyyyMmDd);
  if (!m) {
    throw new TicketBaiValidationError(`Fecha debe ser YYYY-MM-DD, recibido: ${yyyyMmDd}`);
  }
  return `${m[3]}-${m[2]}-${m[1]}`;
}

function formatAmount(n: number): string {
  return n.toFixed(2);
}

/**
 * Construye el XML TicketBAI. El root namespace cambia por territorio.
 */
export function buildTicketBaiXml(input: TicketBaiInvoiceInput): string {
  if (input.lines.length === 0) {
    throw new TicketBaiValidationError('TicketBAI exige al menos una línea');
  }

  const receptorBlock = input.receptor
    ? `      <Destinatarios>
        <IDDestinatario>
          <NIF>${escapeXml(input.receptor.nif)}</NIF>
          <ApellidosNombreRazonSocial>${escapeXml(
            input.receptor.apellidosNombre,
          )}</ApellidosNombreRazonSocial>
        </IDDestinatario>
      </Destinatarios>`
    : '';

  const lineas = input.lines
    .map(
      (l) => `        <IDDetalleFactura>
          <DescripcionDetalle>${escapeXml(l.descripcion)}</DescripcionDetalle>
          <Cantidad>${l.cantidad}</Cantidad>
          <ImporteUnitario>${formatAmount(l.importeUnitario)}</ImporteUnitario>
          <ImporteTotal>${formatAmount(l.importeTotalLinea)}</ImporteTotal>
          <TipoImpositivo>${l.tipoImpositivo}</TipoImpositivo>
        </IDDetalleFactura>`,
    )
    .join('\n');

  const encadenamiento = input.facturaAnterior
    ? `    <EncadenamientoFacturaAnterior>
      <SerieFacturaAnterior>${escapeXml(input.facturaAnterior.serie)}</SerieFacturaAnterior>
      <NumFacturaAnterior>${escapeXml(input.facturaAnterior.numero)}</NumFacturaAnterior>
      <FechaExpedicionFacturaAnterior>${escapeXml(input.facturaAnterior.fechaExpedicion)}</FechaExpedicionFacturaAnterior>
      <SignatureValueFirmaFacturaAnterior>${escapeXml(input.facturaAnterior.huella)}</SignatureValueFirmaFacturaAnterior>
    </EncadenamientoFacturaAnterior>`
    : '';

  // Los 3 territorios usan la misma raíz <T:TicketBai> con diferentes
  // valores en <T:HuellaTBAI> y endpoints distintos. El XML interno es
  // el mismo.
  return `<?xml version="1.0" encoding="UTF-8"?>
<T:TicketBai xmlns:T="urn:ticketbai:emision">
  <Cabecera>
    <IDVersionTBAI>1.2</IDVersionTBAI>
  </Cabecera>
  <Sujetos>
    <Emisor>
      <NIF>${escapeXml(input.nifEmisor)}</NIF>
      <ApellidosNombreRazonSocial>${escapeXml(input.apellidosNombreEmisor)}</ApellidosNombreRazonSocial>
    </Emisor>
${receptorBlock}
  </Sujetos>
  <Factura>
    <CabeceraFactura>
      <SerieFactura>${escapeXml(input.serieFactura)}</SerieFactura>
      <NumFactura>${escapeXml(input.numFactura)}</NumFactura>
      <FechaExpedicionFactura>${escapeXml(input.fechaExpedicion)}</FechaExpedicionFactura>
      <DescripcionFactura>${escapeXml(input.descripcionFactura)}</DescripcionFactura>
    </CabeceraFactura>
    <DatosFactura>
      <DetallesFactura>
${lineas}
      </DetallesFactura>
      <ImporteTotalFactura>${formatAmount(input.importeTotal)}</ImporteTotalFactura>
    </DatosFactura>
    <TipoDesglose>
      <DesgloseFactura>
        <CuotaIVATotal>${formatAmount(input.cuotaIVA)}</CuotaIVATotal>
      </DesgloseFactura>
    </TipoDesglose>
  </Factura>
${encadenamiento}
  <HuellaTBAI>
    <EnvioTipo>N</EnvioTipo>
    <VersionTBAI>1.2</VersionTBAI>
    <Territorio>${input.territorio}</Territorio>
  </HuellaTBAI>
</T:TicketBai>`;
}

/**
 * Devuelve la URL del endpoint de homologación para el territorio.
 * Útil cuando se active envío real — referencia documentada.
 */
export function getHomologacionEndpoint(territorio: TerritorioFiscal): string {
  switch (territorio) {
    case 'BIZKAIA':
      return 'https://pruesarrtbai.bizkaia.eus/sarrerak/alta/RecepcionFactura';
    case 'GIPUZKOA':
      return 'https://tbai-prep.egoitza.gipuzkoa.eus/sarrerak/alta';
    case 'ARABA':
      return 'https://pruebas-ticketbai.araba.eus/TicketBAI/v1/facturas';
  }
}

export function getProduccionEndpoint(territorio: TerritorioFiscal): string {
  switch (territorio) {
    case 'BIZKAIA':
      return 'https://sarrtbai.bizkaia.eus/sarrerak/alta/RecepcionFactura';
    case 'GIPUZKOA':
      return 'https://tbai-z.egoitza.gipuzkoa.eus/sarrerak/alta';
    case 'ARABA':
      return 'https://ticketbai.araba.eus/TicketBAI/v1/facturas';
  }
}
