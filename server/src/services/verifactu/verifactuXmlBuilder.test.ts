import { describe, expect, it } from 'vitest';
import {
  buildVerifactuRegistroXml,
  escapeXml,
  formatAeatDate,
  formatAmount,
  type VerifactuRegistroInput,
} from './verifactuXmlBuilder';
import { GENESIS_HASH } from '../invoiceHash';

function baseInput(): VerifactuRegistroInput {
  return {
    emitter: { taxId: 'B12345674', name: 'Acme SL' },
    receiver: { taxId: 'A87654328', name: 'Cliente SA' },
    invoice: {
      seriesCode: 'A',
      number: 7,
      issueDate: '2026-05-27',
      description: 'Servicios de consultoría mayo 2026',
      invoiceType: 'F1',
      vatBreakdown: [{ taxRate: 21, taxableBase: 1000, taxAmount: 210 }],
      totalAmount: 1210,
    },
    chain: {
      previousHash: GENESIS_HASH,
      currentHash: 'a'.repeat(64),
    },
    generatedAt: new Date('2026-05-27T10:30:00Z'),
  };
}

describe('formatAeatDate', () => {
  it('convierte YYYY-MM-DD → DD-MM-YYYY', () => {
    expect(formatAeatDate('2026-05-27')).toBe('27-05-2026');
    expect(formatAeatDate('2026-01-01')).toBe('01-01-2026');
  });

  it('lanza si el formato de entrada es inválido', () => {
    expect(() => formatAeatDate('27/05/2026')).toThrow();
    expect(() => formatAeatDate('2026-5-7')).not.toThrow(); // permite cero faltante
    expect(() => formatAeatDate('')).toThrow();
  });
});

describe('escapeXml', () => {
  it('escapa los 5 caracteres XML obligatorios', () => {
    expect(escapeXml(`<b>foo & 'bar' "baz"</b>`)).toBe(
      '&lt;b&gt;foo &amp; &apos;bar&apos; &quot;baz&quot;&lt;/b&gt;',
    );
  });

  it('cadena sin caracteres especiales pasa intacta', () => {
    expect(escapeXml('Servicios mayo 2026')).toBe('Servicios mayo 2026');
  });
});

describe('formatAmount', () => {
  it('redondea a 2 decimales con punto', () => {
    expect(formatAmount(1210)).toBe('1210.00');
    expect(formatAmount(123.456)).toBe('123.46');
    expect(formatAmount(0)).toBe('0.00');
  });
});

describe('buildVerifactuRegistroXml', () => {
  it('genera XML válido con namespaces correctos', () => {
    const out = buildVerifactuRegistroXml(baseInput());
    expect(out.xml).toContain('<sum:RegistroFactura');
    expect(out.xml).toContain('xmlns:sum=');
    expect(out.xml).toContain('xmlns:sum1=');
    expect(out.xml).toContain('</sum:RegistroFactura>');
  });

  it('IDFactura tiene NIF emisor + serie-numero + fecha en formato AEAT', () => {
    const out = buildVerifactuRegistroXml(baseInput());
    expect(out.xml).toContain('<sum1:IDEmisorFactura>B12345674</sum1:IDEmisorFactura>');
    expect(out.xml).toContain('<sum1:NumSerieFactura>A-000007</sum1:NumSerieFactura>');
    expect(out.xml).toContain(
      '<sum1:FechaExpedicionFactura>27-05-2026</sum1:FechaExpedicionFactura>',
    );
  });

  it('número de factura se zero-padea a 6 dígitos', () => {
    const input = baseInput();
    input.invoice.number = 1234567;
    const out = buildVerifactuRegistroXml(input);
    expect(out.xml).toContain('<sum1:NumSerieFactura>A-1234567</sum1:NumSerieFactura>');
  });

  it('encadenamiento: PRIMER REGISTRO si previousHash es genesis', () => {
    const out = buildVerifactuRegistroXml(baseInput());
    expect(out.xml).toContain('<sum1:PrimerRegistro>S</sum1:PrimerRegistro>');
    expect(out.xml).not.toContain('<sum1:RegistroAnterior>');
  });

  it('encadenamiento: RegistroAnterior con huella si no es la primera', () => {
    const input = baseInput();
    input.chain.previousHash = 'b'.repeat(64);
    const out = buildVerifactuRegistroXml(input);
    expect(out.xml).toContain('<sum1:RegistroAnterior>');
    expect(out.xml).toContain(
      '<sum1:Huella>bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb</sum1:Huella>',
    );
    expect(out.xml).not.toContain('<sum1:PrimerRegistro>');
  });

  it('sin destinatario (factura simplificada): omite bloque Destinatarios', () => {
    const input = baseInput();
    input.invoice.invoiceType = 'F2';
    input.receiver.taxId = null;
    const out = buildVerifactuRegistroXml(input);
    expect(out.xml).not.toContain('<sum1:Destinatarios>');
  });

  it('múltiples tramos IVA generan múltiples DetalleDesglose', () => {
    const input = baseInput();
    input.invoice.vatBreakdown = [
      { taxRate: 21, taxableBase: 1000, taxAmount: 210 },
      { taxRate: 10, taxableBase: 500, taxAmount: 50 },
      { taxRate: 4, taxableBase: 200, taxAmount: 8 },
    ];
    const out = buildVerifactuRegistroXml(input);
    const matches = out.xml.match(/<sum1:DetalleDesglose>/g);
    expect(matches?.length).toBe(3);
    expect(out.xml).toContain('<sum1:CuotaTotal>268.00</sum1:CuotaTotal>');
  });

  it('descripción se trunca a 500 chars', () => {
    const input = baseInput();
    input.invoice.description = 'X'.repeat(800);
    const out = buildVerifactuRegistroXml(input);
    const match = out.xml.match(/<sum1:DescripcionOperacion>([^<]+)<\/sum1:DescripcionOperacion>/);
    expect(match?.[1]?.length).toBe(500);
  });

  it('huella actual aparece en el campo Huella final', () => {
    const out = buildVerifactuRegistroXml(baseInput());
    expect(out.xml).toContain(`<sum1:Huella>${'a'.repeat(64)}</sum1:Huella>`);
  });

  it('FechaHoraHusoGenRegistro en formato ISO 8601 con Z', () => {
    const out = buildVerifactuRegistroXml(baseInput());
    expect(out.xml).toContain(
      '<sum1:FechaHoraHusoGenRegistro>2026-05-27T10:30:00.000Z</sum1:FechaHoraHusoGenRegistro>',
    );
  });

  it('nombre razón emisor y nombre razón destinatario van escapados', () => {
    const input = baseInput();
    input.emitter.name = 'Foo & Bar S.L.';
    input.receiver.name = '<Adriana> "SA"';
    const out = buildVerifactuRegistroXml(input);
    expect(out.xml).toContain('Foo &amp; Bar S.L.');
    expect(out.xml).toContain('&lt;Adriana&gt; &quot;SA&quot;');
  });

  it('registroId identifica unívocamente al registro', () => {
    const out = buildVerifactuRegistroXml(baseInput());
    expect(out.registroId).toBe('B12345674|A-000007|2026-05-27');
  });

  it('SistemaInformatico identifica Gainora', () => {
    const out = buildVerifactuRegistroXml(baseInput());
    expect(out.xml).toContain(
      '<sum1:NombreSistemaInformatico>Gainora SaaS</sum1:NombreSistemaInformatico>',
    );
    expect(out.xml).toContain('<sum1:NombreRazon>Gainora</sum1:NombreRazon>');
  });
});
