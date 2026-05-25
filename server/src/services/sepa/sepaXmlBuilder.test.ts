import { describe, it, expect } from 'vitest';
import {
  buildSepaXml,
  buildMandateText,
  validateIbanFormat,
  validateSepaInput,
  SepaValidationError,
  type SepaBatchInput,
} from './sepaXmlBuilder';

function batch(overrides: Partial<SepaBatchInput> = {}): SepaBatchInput {
  return {
    messageId: 'MSG-2026-05-25-001',
    creationDate: '2026-05-25',
    requestedCollectionDate: '2026-06-05',
    creditor: {
      name: 'Manuel Laguna',
      iban: 'ES9121000418450200051332',
      bic: 'CAIXESBBXXX',
      creditorId: 'ES12000A12345678',
    },
    transactions: [
      {
        endToEndId: 'TX-001',
        amount: 100.5,
        remittanceInfo: 'Factura A-2026-0042',
        debtor: {
          name: 'Pedro García SL',
          iban: 'ES7300810000000000123456',
        },
        mandate: {
          mandateId: 'MAND-001',
          signatureDate: '2026-04-15',
        },
        sequenceType: 'RCUR',
      },
    ],
    ...overrides,
  };
}

describe('validateIbanFormat', () => {
  it('acepta IBAN ES bien formado', () => {
    expect(validateIbanFormat('ES9121000418450200051332')).toBe(true);
  });

  it('rechaza IBAN demasiado corto', () => {
    expect(validateIbanFormat('ES91')).toBe(false);
  });

  it('rechaza IBAN con caracteres inválidos', () => {
    expect(validateIbanFormat('ES@12345')).toBe(false);
  });

  it('limpia espacios y normaliza', () => {
    expect(validateIbanFormat('ES91 2100 0418 4502 0005 1332')).toBe(true);
  });
});

describe('validateSepaInput', () => {
  it('input válido no lanza', () => {
    expect(() => validateSepaInput(batch())).not.toThrow();
  });

  it('sin transacciones → error', () => {
    expect(() => validateSepaInput(batch({ transactions: [] }))).toThrow(SepaValidationError);
  });

  it('IBAN acreedor inválido → error', () => {
    const b = batch();
    b.creditor.iban = 'INVALID';
    expect(() => validateSepaInput(b)).toThrow(/acreedor/);
  });

  it('CreditorId inválido → error', () => {
    const b = batch();
    b.creditor.creditorId = 'NOOO';
    expect(() => validateSepaInput(b)).toThrow(/Creditor ID/);
  });

  it('amount <=0 → error', () => {
    const b = batch();
    b.transactions[0]!.amount = -10;
    expect(() => validateSepaInput(b)).toThrow(/>0/);
  });

  it('fecha de firma con formato malo → error', () => {
    const b = batch();
    b.transactions[0]!.mandate.signatureDate = '15-04-2026';
    expect(() => validateSepaInput(b)).toThrow(/YYYY-MM-DD/);
  });
});

describe('buildSepaXml', () => {
  it('genera XML con cabecera pain.008.001.02', () => {
    const xml = buildSepaXml(batch());
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('xmlns="urn:iso:std:iso:20022:tech:xsd:pain.008.001.02"');
    expect(xml).toContain('<CstmrDrctDbtInitn>');
  });

  it('incluye MsgId y CtrlSum correctos', () => {
    const xml = buildSepaXml(batch());
    expect(xml).toContain('<MsgId>MSG-2026-05-25-001</MsgId>');
    expect(xml).toContain('<CtrlSum>100.50</CtrlSum>');
  });

  it('incluye acreedor con IBAN sin espacios', () => {
    const b = batch();
    b.creditor.iban = 'ES91 2100 0418 4502 0005 1332';
    const xml = buildSepaXml(b);
    expect(xml).toContain('<IBAN>ES9121000418450200051332</IBAN>');
  });

  it('incluye deudor', () => {
    const xml = buildSepaXml(batch());
    expect(xml).toContain('<Nm>Pedro García SL</Nm>');
    expect(xml).toContain('<IBAN>ES7300810000000000123456</IBAN>');
  });

  it('incluye MandateId y signatureDate', () => {
    const xml = buildSepaXml(batch());
    expect(xml).toContain('<MndtId>MAND-001</MndtId>');
    expect(xml).toContain('<DtOfSgntr>2026-04-15</DtOfSgntr>');
  });

  it('agrupa por sequenceType (FRST vs RCUR vs OOFF)', () => {
    const b = batch({
      transactions: [
        {
          endToEndId: 'TX-1',
          amount: 100,
          remittanceInfo: 'X',
          debtor: { name: 'D1', iban: 'ES9121000418450200051332' },
          mandate: { mandateId: 'M1', signatureDate: '2026-04-01' },
          sequenceType: 'FRST',
        },
        {
          endToEndId: 'TX-2',
          amount: 200,
          remittanceInfo: 'Y',
          debtor: { name: 'D2', iban: 'ES7300810000000000123456' },
          mandate: { mandateId: 'M2', signatureDate: '2026-04-01' },
          sequenceType: 'RCUR',
        },
      ],
    });
    const xml = buildSepaXml(b);
    expect(xml).toContain('<SeqTp>FRST</SeqTp>');
    expect(xml).toContain('<SeqTp>RCUR</SeqTp>');
    // Cada uno con su PaymentInfo separado
    const matches = xml.match(/<PmtInf>/g);
    expect(matches?.length).toBe(2);
  });

  it('incluye remittanceInfo escapada', () => {
    const b = batch();
    b.transactions[0]!.remittanceInfo = 'Factura A & B <test>';
    const xml = buildSepaXml(b);
    expect(xml).toContain('Factura A &amp; B &lt;test&gt;');
  });

  it('lanza si validación falla', () => {
    expect(() => buildSepaXml(batch({ transactions: [] }))).toThrow();
  });

  it('CtrlSum total suma todas las transacciones', () => {
    const b = batch({
      transactions: [
        {
          endToEndId: 'a',
          amount: 100,
          remittanceInfo: 'x',
          debtor: { name: 'D', iban: 'ES9121000418450200051332' },
          mandate: { mandateId: 'M', signatureDate: '2026-04-01' },
          sequenceType: 'RCUR',
        },
        {
          endToEndId: 'b',
          amount: 50.25,
          remittanceInfo: 'y',
          debtor: { name: 'D', iban: 'ES7300810000000000123456' },
          mandate: { mandateId: 'M2', signatureDate: '2026-04-01' },
          sequenceType: 'RCUR',
        },
      ],
    });
    const xml = buildSepaXml(b);
    expect(xml).toContain('<CtrlSum>150.25</CtrlSum>');
  });

  it('NbOfTxs cuenta correcto', () => {
    const b = batch({
      transactions: [
        {
          endToEndId: 'a',
          amount: 1,
          remittanceInfo: 'x',
          debtor: { name: 'D', iban: 'ES9121000418450200051332' },
          mandate: { mandateId: 'M', signatureDate: '2026-04-01' },
          sequenceType: 'RCUR',
        },
        {
          endToEndId: 'b',
          amount: 2,
          remittanceInfo: 'y',
          debtor: { name: 'D', iban: 'ES7300810000000000123456' },
          mandate: { mandateId: 'M2', signatureDate: '2026-04-01' },
          sequenceType: 'RCUR',
        },
      ],
    });
    const xml = buildSepaXml(b);
    expect(xml).toMatch(/<NbOfTxs>2<\/NbOfTxs>/);
  });
});

describe('buildMandateText', () => {
  it('incluye datos clave del mandato', () => {
    const text = buildMandateText({
      creditor: {
        name: 'Manuel',
        iban: 'ES91',
        bic: 'X',
        creditorId: 'ES12000A12345678',
      },
      debtor: { name: 'Pedro', iban: 'ES73' },
      mandate: { mandateId: 'M1', signatureDate: '2026-05-01' },
      mandateType: 'recurrent',
    });
    expect(text).toContain('Manuel');
    expect(text).toContain('Pedro');
    expect(text).toContain('M1');
    expect(text).toContain('2026-05-01');
    expect(text).toContain('recurrente');
  });

  it('menciona derecho a reembolso en 8 semanas', () => {
    const text = buildMandateText({
      creditor: { name: 'X', iban: 'ES91', bic: 'X', creditorId: 'ES12000A12345678' },
      debtor: { name: 'Y', iban: 'ES73' },
      mandate: { mandateId: 'M', signatureDate: '2026-01-01' },
      mandateType: 'one-off',
    });
    expect(text).toContain('8 semanas');
  });

  it('one-off vs recurrent en el texto', () => {
    const t1 = buildMandateText({
      creditor: { name: 'X', iban: 'ES91', bic: 'X', creditorId: 'ES12000A12345678' },
      debtor: { name: 'Y', iban: 'ES73' },
      mandate: { mandateId: 'M', signatureDate: '2026-01-01' },
      mandateType: 'one-off',
    });
    expect(t1).toContain('único');
    const t2 = buildMandateText({
      creditor: { name: 'X', iban: 'ES91', bic: 'X', creditorId: 'ES12000A12345678' },
      debtor: { name: 'Y', iban: 'ES73' },
      mandate: { mandateId: 'M', signatureDate: '2026-01-01' },
      mandateType: 'recurrent',
    });
    expect(t2).toContain('recurrente');
  });
});
