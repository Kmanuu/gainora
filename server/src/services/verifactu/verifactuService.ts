// ============================================================================
// verifactuService.ts — Orquestador: Invoice → Registro XML → Provider → BD
// ============================================================================

import type { PrismaClient, VerifactuStatus } from '@prisma/client';
import { GENESIS_HASH } from '../invoiceHash.js';
import { IVerifactuProvider, SubmissionStatus } from './verifactuClient.js';
import { buildVerifactuRegistroXml, type VerifactuRegistroInput } from './verifactuXmlBuilder.js';

export class VerifactuError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'VerifactuError';
  }
}

function mapStatus(s: SubmissionStatus): VerifactuStatus {
  return s; // 1:1 nombres
}

export interface SubmitDeps {
  prisma: PrismaClient;
  provider: IVerifactuProvider;
  now?: () => Date;
}

/// Envía una factura emitida a Verifactu. Pasos:
///   1. Verifica que la factura existe en este tenant y está ISSUED/PAID.
///   2. Construye VerifactuRegistroInput a partir de la factura + líneas.
///   3. Calcula el desglose de IVA agregando líneas por taxRate.
///   4. Construye el XML con buildVerifactuRegistroXml.
///   5. Llama provider.submit.
///   6. Persiste VerifactuSubmission con request_xml/response/status.
/// Es idempotente sobre los datos AEAT (no se reenvía si ya ACCEPTED).
export async function submitInvoiceToVerifactu(
  deps: SubmitDeps,
  args: { tenantId: string; invoiceId: string },
) {
  const now = (deps.now ?? (() => new Date()))();
  const invoice = await deps.prisma.invoice.findFirst({
    where: { id: args.invoiceId, tenantId: args.tenantId },
    include: {
      lines: true,
      client: true,
      tenant: true,
      series: true,
    },
  });
  if (!invoice) {
    throw new VerifactuError('INVOICE_NOT_FOUND', 'Factura no encontrada en este tenant.');
  }
  if (invoice.status !== 'ISSUED' && invoice.status !== 'PAID') {
    throw new VerifactuError(
      'INVOICE_NOT_ISSUED',
      `Solo se pueden enviar facturas en estado ISSUED o PAID. Esta está en ${invoice.status}.`,
    );
  }
  if (!invoice.tenant.taxId) {
    throw new VerifactuError(
      'EMITTER_TAX_ID_MISSING',
      'El tenant no tiene NIF/CIF configurado en Ajustes.',
    );
  }

  // Si ya hay un submission ACCEPTED, no reenviar.
  const existingAccepted = await deps.prisma.verifactuSubmission.findFirst({
    where: { invoiceId: invoice.id, status: 'ACCEPTED' },
  });
  if (existingAccepted) {
    return {
      submission: existingAccepted,
      alreadyAccepted: true,
    };
  }

  // Agregar IVA por taxRate. La BD guarda lineNet (base) pero no
  // vatAmount por línea — lo calculamos aquí: lineNet * vatRate / 100.
  const vatMap = new Map<number, { taxableBase: number; taxAmount: number }>();
  for (const line of invoice.lines) {
    const rate = Number(line.vatRate);
    const base = Number(line.lineNet);
    const tax = round2((base * rate) / 100);
    const cur = vatMap.get(rate) ?? { taxableBase: 0, taxAmount: 0 };
    cur.taxableBase = round2(cur.taxableBase + base);
    cur.taxAmount = round2(cur.taxAmount + tax);
    vatMap.set(rate, cur);
  }
  const vatBreakdown = [...vatMap.entries()].map(([taxRate, v]) => ({
    taxRate,
    taxableBase: v.taxableBase,
    taxAmount: v.taxAmount,
  }));

  if (invoice.number === null) {
    throw new VerifactuError(
      'INVOICE_NOT_NUMBERED',
      'La factura todavía no tiene número asignado — emítela primero.',
    );
  }

  const registroInput: VerifactuRegistroInput = {
    emitter: { taxId: invoice.tenant.taxId, name: invoice.tenant.name },
    receiver: {
      taxId: invoice.client?.taxId ?? null,
      name: invoice.client?.name ?? 'Consumidor final',
    },
    invoice: {
      seriesCode: invoice.series.code,
      number: invoice.number,
      issueDate: toIsoDate(invoice.issueDate),
      description: invoice.notes ?? `Factura ${invoice.series.code}-${invoice.number}`,
      invoiceType: invoice.rectifiesInvoiceId ? 'R1' : 'F1',
      vatBreakdown,
      totalAmount: Number(invoice.totalGross),
    },
    chain: {
      previousHash: invoice.previousHash ?? GENESIS_HASH,
      currentHash: invoice.currentHash ?? GENESIS_HASH,
    },
    generatedAt: now,
  };

  const { xml: registroXml } = buildVerifactuRegistroXml(registroInput);

  const submissionStub = await deps.prisma.verifactuSubmission.create({
    data: {
      tenantId: args.tenantId,
      invoiceId: invoice.id,
      status: 'PENDING',
      requestXml: registroXml,
      attempts: 1,
    },
  });

  try {
    const result = await deps.provider.submit({
      registroXml,
      tenantTaxId: invoice.tenant.taxId,
    });
    const updated = await deps.prisma.verifactuSubmission.update({
      where: { id: submissionStub.id },
      data: {
        status: mapStatus(result.status),
        responseCode: result.responseCode,
        responseMessage: result.responseMessage,
        responseXml: result.responseXml,
        submittedAt: now,
        acknowledgedAt: now,
      },
    });
    return { submission: updated, alreadyAccepted: false };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error desconocido enviando a AEAT.';
    const updated = await deps.prisma.verifactuSubmission.update({
      where: { id: submissionStub.id },
      data: {
        status: 'ERROR',
        responseCode: 'EXCEPTION',
        responseMessage: message,
        submittedAt: now,
      },
    });
    return { submission: updated, alreadyAccepted: false };
  }
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
