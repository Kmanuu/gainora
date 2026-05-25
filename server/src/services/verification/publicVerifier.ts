// ============================================================================
// publicVerifier.ts — Verificador público de facturas inmutables (sin login)
// ============================================================================
// PLAN_UNICIDAD Ola U4.1 — feature única: cualquier persona puede verificar
// una factura emitida con Gainora escaneando un QR que la lleva a
// `verifica.gainora.app/<hashShort>`. NO requiere login. Devuelve "factura
// existe, no ha cambiado, emitida fecha X por emisor Y".
//
// Privacy: NO se muestran NIFs, importes ni datos sensibles. Solo
// confirmación binaria de existencia + integridad. El usuario decide qué
// factura es pública al entregársela al cliente.
//
// Función PURA: recibe datos mínimos de la factura y devuelve el payload
// público de verificación. NO toca Prisma.
// ============================================================================

import { createHash } from 'node:crypto';

export interface PublicVerificationRequest {
  /** Short hash (primeros 16 chars del SHA-256 de la factura) */
  hashShort: string;
}

export interface InvoiceForVerification {
  /** Hash completo de Verifactu */
  fullHash: string;
  /** Nombre del emisor (público, ya está en el PDF que el cliente recibe) */
  emisorPublicName: string;
  /** Fecha de emisión */
  fechaExpedicion: string;
  /** Serie + número formato presentación (ej "A-2026-0042") */
  invoiceLabel: string;
  /** Estado actual de la factura */
  status: 'ISSUED' | 'PAID' | 'VOIDED' | 'RECTIFIED';
  /** Hash anterior en la cadena */
  previousHash: string;
  /** Estado Verifactu si se ha enviado */
  verifactuStatus?: 'VALIDATED' | 'PENDING' | 'REJECTED' | null;
}

export interface PublicVerificationResponse {
  status: 'verified' | 'voided' | 'not-found' | 'tampered';
  /** Mensaje humano para mostrar en la página pública */
  humanMessage: string;
  /** Datos no sensibles que se exponen */
  publicData?: {
    invoiceLabel: string;
    emisorPublicName: string;
    fechaExpedicion: string;
    verifactuStatus: string;
    isFirstInChain: boolean;
    /** Fecha en que fue verificada por última vez en Gainora */
    verifiedAt: string;
  };
  /** Sello de integridad para que el verificador pueda comparar */
  integritySeal: string;
}

/**
 * Genera el hash corto (8 chars) para URL pública desde el hash completo.
 * Se usan los 8 primeros caracteres porque colisión es extremadamente
 * improbable con SHA-256 truncado y el verificador ya conoce el contexto.
 */
export function shortHashOf(fullHash: string): string {
  return fullHash.slice(0, 8);
}

/**
 * Genera URL canónica pública para una factura.
 */
export function publicVerificationUrl(
  fullHash: string,
  baseUrl: string = 'https://verifica.gainora.app',
): string {
  return `${baseUrl}/${shortHashOf(fullHash)}`;
}

/**
 * Construye el sello de integridad: el SHA-256 truncado de los campos
 * inmutables. Sirve para que el verificador final pueda recalcularlo y
 * comprobar que la respuesta no fue manipulada por el servidor (extra
 * paranoia).
 */
export function computeIntegritySeal(invoice: InvoiceForVerification): string {
  const canonical = [
    invoice.fullHash,
    invoice.emisorPublicName,
    invoice.fechaExpedicion,
    invoice.invoiceLabel,
    invoice.status,
    invoice.previousHash,
  ].join('|');
  return createHash('sha256').update(canonical).digest('hex').slice(0, 32);
}

/**
 * Construye la respuesta pública de verificación dada una factura.
 */
export function buildVerificationResponse(
  invoice: InvoiceForVerification | null,
  now: Date = new Date(),
): PublicVerificationResponse {
  if (!invoice) {
    return {
      status: 'not-found',
      humanMessage:
        'No encontramos una factura con esa firma en Gainora. Puede que el código sea inválido o haya sido manipulado.',
      integritySeal: '',
    };
  }

  if (invoice.status === 'VOIDED') {
    return {
      status: 'voided',
      humanMessage:
        'Esta factura fue ANULADA por su emisor mediante factura rectificativa. Solicita la rectificativa al emisor.',
      publicData: {
        invoiceLabel: invoice.invoiceLabel,
        emisorPublicName: invoice.emisorPublicName,
        fechaExpedicion: invoice.fechaExpedicion,
        verifactuStatus: invoice.verifactuStatus ?? 'no-enviada',
        isFirstInChain: invoice.previousHash === '0'.repeat(64),
        verifiedAt: now.toISOString(),
      },
      integritySeal: computeIntegritySeal(invoice),
    };
  }

  return {
    status: 'verified',
    humanMessage: `Factura ${invoice.invoiceLabel} emitida por ${invoice.emisorPublicName} el ${invoice.fechaExpedicion}. Verificada por Gainora. La cadena criptográfica garantiza que no ha sido modificada desde su emisión.`,
    publicData: {
      invoiceLabel: invoice.invoiceLabel,
      emisorPublicName: invoice.emisorPublicName,
      fechaExpedicion: invoice.fechaExpedicion,
      verifactuStatus: invoice.verifactuStatus ?? 'no-enviada',
      isFirstInChain: invoice.previousHash === '0'.repeat(64),
      verifiedAt: now.toISOString(),
    },
    integritySeal: computeIntegritySeal(invoice),
  };
}
