// ============================================================================
// sepaXmlBuilder.ts — Generador SEPA Direct Debit XML (pain.008.001.02)
// ============================================================================
// PLAN_UNICIDAD Ola U5 — domiciliación SEPA sin Stripe. El autónomo emite
// factura recurrente, el cliente firma mandato SEPA una vez, y Gainora
// genera el fichero XML que el autónomo sube al banco. Coste: ~0,30€ por
// transacción en banco vs 2,9% de Stripe.
//
// Estándar EPC: SEPA Direct Debit Core, pain.008.001.02.
// Schema oficial: https://www.iso20022.org/iso-20022-message-definitions
//
// IMPORTANTE: este XML lo descarga el usuario y lo SUBE manualmente al
// portal de su banco. Gainora NO firma con certificado bancario.
// ============================================================================

import { escapeXml } from '../verifactu/payloadBuilder.js';

export type DirectDebitSequenceType = 'FRST' | 'RCUR' | 'OOFF' | 'FNAL';

export interface SepaCreditor {
  /** Nombre del autónomo emisor */
  name: string;
  /** IBAN del autónomo (recibe el cobro) */
  iban: string;
  /** BIC del banco del autónomo */
  bic: string;
  /** Identificador de acreedor SEPA (asignado por el banco a cada empresa).
   *  Formato: PAÍS + 2 dígitos control + identificador
   *  Ejemplo: ES12000A12345678 */
  creditorId: string;
}

export interface SepaDebtor {
  /** Nombre del cliente final que pagará */
  name: string;
  /** IBAN del cliente */
  iban: string;
  /** BIC opcional (no requerido para EU domestic en SEPA Core) */
  bic?: string;
}

export interface SepaMandate {
  /** Identificador único del mandato (asignado por el creditor) */
  mandateId: string;
  /** Fecha de firma del mandato por el cliente (ISO YYYY-MM-DD) */
  signatureDate: string;
}

export interface SepaTransaction {
  /** ID único de esta transacción (e2e) */
  endToEndId: string;
  /** Importe en € a cobrar */
  amount: number;
  /** Concepto que verá el cliente en su extracto */
  remittanceInfo: string;
  /** Datos del deudor */
  debtor: SepaDebtor;
  /** Mandato firmado */
  mandate: SepaMandate;
  /** Tipo de secuencia: FRST primera, RCUR recurrente, OOFF única, FNAL final */
  sequenceType: DirectDebitSequenceType;
}

export interface SepaBatchInput {
  /** ID único del fichero (será el MessageId en SEPA) */
  messageId: string;
  /** Fecha de creación ISO (YYYY-MM-DD) */
  creationDate: string;
  /** Fecha de cobro solicitada (ISO YYYY-MM-DD) — al menos 5 días hábiles después */
  requestedCollectionDate: string;
  creditor: SepaCreditor;
  transactions: SepaTransaction[];
}

export class SepaValidationError extends Error {}

/**
 * Valida que un IBAN tenga formato razonable (no algoritmo MOD-97 completo).
 * Para producción ideal usar lib específica.
 */
export function validateIbanFormat(iban: string): boolean {
  const clean = iban.replace(/\s/g, '').toUpperCase();
  if (clean.length < 15 || clean.length > 34) return false;
  if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(clean)) return false;
  return true;
}

export function validateSepaInput(input: SepaBatchInput): void {
  if (input.transactions.length === 0) {
    throw new SepaValidationError('Batch SEPA debe tener al menos 1 transacción');
  }
  if (!validateIbanFormat(input.creditor.iban)) {
    throw new SepaValidationError(`IBAN del acreedor inválido: ${input.creditor.iban}`);
  }
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(input.creditor.creditorId.replace(/\s/g, ''))) {
    throw new SepaValidationError(`Creditor ID SEPA inválido: ${input.creditor.creditorId}`);
  }
  for (const tx of input.transactions) {
    if (!validateIbanFormat(tx.debtor.iban)) {
      throw new SepaValidationError(`IBAN deudor inválido en transacción ${tx.endToEndId}`);
    }
    if (tx.amount <= 0) {
      throw new SepaValidationError(`Importe debe ser >0 en transacción ${tx.endToEndId}`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tx.mandate.signatureDate)) {
      throw new SepaValidationError(
        `Fecha firma mandato debe ser YYYY-MM-DD: ${tx.mandate.signatureDate}`,
      );
    }
  }
}

function fmtAmount(amount: number): string {
  return amount.toFixed(2);
}

function totalAmount(transactions: SepaTransaction[]): number {
  return Math.round(transactions.reduce((s, t) => s + t.amount, 0) * 100) / 100;
}

function buildPaymentInfoBlock(input: SepaBatchInput, seqType: DirectDebitSequenceType): string {
  const transactionsOfType = input.transactions.filter((t) => t.sequenceType === seqType);
  if (transactionsOfType.length === 0) return '';

  const total = totalAmount(transactionsOfType);
  const txBlocks = transactionsOfType
    .map(
      (t) => `      <DrctDbtTxInf>
        <PmtId>
          <EndToEndId>${escapeXml(t.endToEndId)}</EndToEndId>
        </PmtId>
        <InstdAmt Ccy="EUR">${fmtAmount(t.amount)}</InstdAmt>
        <DrctDbtTx>
          <MndtRltdInf>
            <MndtId>${escapeXml(t.mandate.mandateId)}</MndtId>
            <DtOfSgntr>${t.mandate.signatureDate}</DtOfSgntr>
          </MndtRltdInf>
        </DrctDbtTx>
        ${t.debtor.bic ? `<DbtrAgt><FinInstnId><BIC>${escapeXml(t.debtor.bic)}</BIC></FinInstnId></DbtrAgt>` : '<DbtrAgt><FinInstnId><Othr><Id>NOTPROVIDED</Id></Othr></FinInstnId></DbtrAgt>'}
        <Dbtr>
          <Nm>${escapeXml(t.debtor.name)}</Nm>
        </Dbtr>
        <DbtrAcct>
          <Id>
            <IBAN>${escapeXml(t.debtor.iban.replace(/\s/g, ''))}</IBAN>
          </Id>
        </DbtrAcct>
        <RmtInf>
          <Ustrd>${escapeXml(t.remittanceInfo)}</Ustrd>
        </RmtInf>
      </DrctDbtTxInf>`,
    )
    .join('\n');

  return `    <PmtInf>
      <PmtInfId>${escapeXml(input.messageId)}-${seqType}</PmtInfId>
      <PmtMtd>DD</PmtMtd>
      <NbOfTxs>${transactionsOfType.length}</NbOfTxs>
      <CtrlSum>${fmtAmount(total)}</CtrlSum>
      <PmtTpInf>
        <SvcLvl><Cd>SEPA</Cd></SvcLvl>
        <LclInstrm><Cd>CORE</Cd></LclInstrm>
        <SeqTp>${seqType}</SeqTp>
      </PmtTpInf>
      <ReqdColltnDt>${input.requestedCollectionDate}</ReqdColltnDt>
      <Cdtr>
        <Nm>${escapeXml(input.creditor.name)}</Nm>
      </Cdtr>
      <CdtrAcct>
        <Id>
          <IBAN>${escapeXml(input.creditor.iban.replace(/\s/g, ''))}</IBAN>
        </Id>
      </CdtrAcct>
      <CdtrAgt>
        <FinInstnId>
          <BIC>${escapeXml(input.creditor.bic)}</BIC>
        </FinInstnId>
      </CdtrAgt>
      <ChrgBr>SLEV</ChrgBr>
      <CdtrSchmeId>
        <Id>
          <PrvtId>
            <Othr>
              <Id>${escapeXml(input.creditor.creditorId)}</Id>
              <SchmeNm><Prtry>SEPA</Prtry></SchmeNm>
            </Othr>
          </PrvtId>
        </Id>
      </CdtrSchmeId>
${txBlocks}
    </PmtInf>`;
}

/**
 * Construye el XML SEPA pain.008.001.02 completo listo para subir al banco.
 */
export function buildSepaXml(input: SepaBatchInput): string {
  validateSepaInput(input);
  const total = totalAmount(input.transactions);
  const numTxs = input.transactions.length;

  // PaymentInfo se separa por SequenceType (norma EPC)
  const seqTypes: DirectDebitSequenceType[] = ['FRST', 'RCUR', 'OOFF', 'FNAL'];
  const paymentInfoBlocks = seqTypes
    .map((seq) => buildPaymentInfoBlock(input, seq))
    .filter((b) => b.length > 0)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.008.001.02"
          xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <CstmrDrctDbtInitn>
    <GrpHdr>
      <MsgId>${escapeXml(input.messageId)}</MsgId>
      <CreDtTm>${input.creationDate}T00:00:00</CreDtTm>
      <NbOfTxs>${numTxs}</NbOfTxs>
      <CtrlSum>${fmtAmount(total)}</CtrlSum>
      <InitgPty>
        <Nm>${escapeXml(input.creditor.name)}</Nm>
        <Id>
          <PrvtId>
            <Othr>
              <Id>${escapeXml(input.creditor.creditorId)}</Id>
            </Othr>
          </PrvtId>
        </Id>
      </InitgPty>
    </GrpHdr>
${paymentInfoBlocks}
  </CstmrDrctDbtInitn>
</Document>`;
}

/**
 * Genera el texto del mandato SEPA que el cliente firma (impreso o
 * por email link). Estándar EPC con todos los campos obligatorios.
 */
export function buildMandateText(input: {
  creditor: SepaCreditor;
  debtor: SepaDebtor;
  mandate: SepaMandate;
  mandateType: 'recurrent' | 'one-off';
}): string {
  return `MANDATO SEPA DE ADEUDO DIRECTO

Referencia del mandato: ${input.mandate.mandateId}

Mediante la firma de este formulario de mandato, el deudor autoriza al
acreedor a enviar instrucciones a su entidad financiera para adeudar
en su cuenta, y a la entidad financiera para adeudar en su cuenta
de conformidad con las instrucciones del acreedor.

ACREEDOR
Nombre: ${input.creditor.name}
Identificador del acreedor (CreditorId): ${input.creditor.creditorId}
IBAN destinatario: ${input.creditor.iban}

DEUDOR
Nombre: ${input.debtor.name}
IBAN: ${input.debtor.iban}

TIPO DE PAGO
${input.mandateType === 'recurrent' ? 'Pago recurrente' : 'Pago único'}

Como parte de sus derechos, usted está legitimado al reembolso por
su entidad financiera de acuerdo con los términos y condiciones del
contrato con su entidad. Cualquier reembolso debe ser solicitado dentro
de las 8 semanas siguientes a la fecha del adeudo en cuenta.

Fecha de firma: ${input.mandate.signatureDate}
Lugar: __________________________

Firma del deudor:


_____________________________________`;
}
