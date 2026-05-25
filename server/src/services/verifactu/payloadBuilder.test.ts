import { describe, it, expect } from 'vitest';
import {
  buildRegistroFactura,
  buildSubmissionEnvelope,
  escapeXml,
  validateRegistro,
  VerifactuValidationError,
  type VerifactuRegistroInput,
} from './payloadBuilder';

const GENESIS = '0'.repeat(64);
const HASH_A = 'a'.repeat(64);
const HASH_B = 'b'.repeat(64);

const validBase: VerifactuRegistroInput = {
  nifEmisor: '12345678Z',
  nombreEmisor: 'Manuel Laguna',
  nifReceptor: 'B98765432',
  nombreReceptor: 'Cliente SL',
  serie: 'A',
  numero: '0001',
  fechaExpedicion: '2026-05-25',
  tipoFactura: 'F1',
  descripcionOperacion: 'Servicios profesionales mayo 2026',
  importeTotal: 121.0,
  desglose: [{ tipoImpositivo: 21, baseImponible: 100, cuotaRepercutida: 21 }],
  currentHash: HASH_A,
  previousHash: GENESIS,
};

describe('escapeXml', () => {
  it('escapa &, <, >, ", \'', () => {
    expect(escapeXml('a & <b> "c" \'d\'')).toBe('a &amp; &lt;b&gt; &quot;c&quot; &apos;d&apos;');
  });

  it('preserva texto normal', () => {
    expect(escapeXml('Manuel Laguna 2026')).toBe('Manuel Laguna 2026');
  });

  it('escapa caracteres unicode comunes sin tocarlos', () => {
    expect(escapeXml('Ñoño €1.500')).toBe('Ñoño €1.500');
  });
});

describe('buildRegistroFactura', () => {
  it('incluye los datos del emisor y serie/número concatenados', () => {
    const xml = buildRegistroFactura(validBase);
    expect(xml).toContain('<sum1:IDEmisorFactura>12345678Z</sum1:IDEmisorFactura>');
    expect(xml).toContain('<sum1:NumSerieFactura>A0001</sum1:NumSerieFactura>');
    expect(xml).toContain('<sum1:FechaExpedicionFactura>2026-05-25</sum1:FechaExpedicionFactura>');
  });

  it('incluye destinatario si nifReceptor presente', () => {
    const xml = buildRegistroFactura(validBase);
    expect(xml).toContain('<sum1:NIF>B98765432</sum1:NIF>');
    expect(xml).toContain('<sum1:NombreRazon>Cliente SL</sum1:NombreRazon>');
  });

  it('omite destinatarios en factura simplificada (sin receptor)', () => {
    const simpl: VerifactuRegistroInput = {
      ...validBase,
      tipoFactura: 'F2',
      nifReceptor: null,
      nombreReceptor: null,
    };
    const xml = buildRegistroFactura(simpl);
    expect(xml).not.toContain('Destinatarios');
  });

  it('escapa caracteres especiales del nombre', () => {
    const xml = buildRegistroFactura({
      ...validBase,
      nombreEmisor: 'Manuel & Asociados',
    });
    expect(xml).toContain('Manuel &amp; Asociados');
  });

  it('PrimerRegistro = S cuando previousHash es génesis', () => {
    const xml = buildRegistroFactura(validBase);
    expect(xml).toContain('<sum1:PrimerRegistro>S</sum1:PrimerRegistro>');
  });

  it('PrimerRegistro = N cuando previousHash NO es génesis', () => {
    const xml = buildRegistroFactura({ ...validBase, previousHash: HASH_B });
    expect(xml).toContain('<sum1:PrimerRegistro>N</sum1:PrimerRegistro>');
  });

  it('cuota total = suma de cuotas del desglose', () => {
    const xml = buildRegistroFactura({
      ...validBase,
      desglose: [
        { tipoImpositivo: 21, baseImponible: 100, cuotaRepercutida: 21 },
        { tipoImpositivo: 10, baseImponible: 200, cuotaRepercutida: 20 },
      ],
    });
    expect(xml).toContain('<sum1:CuotaTotal>41.00</sum1:CuotaTotal>');
  });

  it('importes con 2 decimales (formato AEAT)', () => {
    const xml = buildRegistroFactura({
      ...validBase,
      importeTotal: 121,
      desglose: [{ tipoImpositivo: 21, baseImponible: 100, cuotaRepercutida: 21 }],
    });
    expect(xml).toContain('<sum1:ImporteTotal>121.00</sum1:ImporteTotal>');
    expect(xml).toContain('<sum1:BaseImponible>100.00</sum1:BaseImponible>');
  });

  it('incluye huella y previousHash', () => {
    const xml = buildRegistroFactura(validBase);
    expect(xml).toContain(`<sum1:Huella>${HASH_A}</sum1:Huella>`);
    expect(xml).toContain(`<sum1:Huella>${GENESIS}</sum1:Huella>`);
  });

  it('incluye factura rectificada cuando se pasa', () => {
    const xml = buildRegistroFactura({
      ...validBase,
      tipoFactura: 'R1',
      facturaRectificada: { serie: 'A', numero: '0001' },
    });
    expect(xml).toContain('FacturasRectificadas');
    expect(xml).toContain('A0001');
  });
});

describe('buildSubmissionEnvelope', () => {
  it('envuelve un único RegistroAlta en SOAP:Envelope', () => {
    const env = buildSubmissionEnvelope([validBase]);
    expect(env).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(env).toContain('<soapenv:Envelope');
    expect(env).toContain('<sum:RegFactuSistemaFacturacion>');
    expect(env).toContain('<sum1:RegistroAlta>');
  });

  it('agrupa múltiples RegistroAlta en un único envelope', () => {
    const env = buildSubmissionEnvelope([
      validBase,
      { ...validBase, numero: '0002', currentHash: HASH_B, previousHash: HASH_A },
    ]);
    const matches = env.match(/<sum1:RegistroAlta>/g);
    expect(matches?.length).toBe(2);
  });
});

describe('validateRegistro', () => {
  it('acepta el caso válido', () => {
    expect(() => validateRegistro(validBase)).not.toThrow();
  });

  it('rechaza nifEmisor vacío', () => {
    expect(() => validateRegistro({ ...validBase, nifEmisor: '' })).toThrow(
      VerifactuValidationError,
    );
  });

  it('rechaza fechaExpedicion con formato incorrecto', () => {
    expect(() => validateRegistro({ ...validBase, fechaExpedicion: '25/05/2026' })).toThrow(
      /YYYY-MM-DD/,
    );
  });

  it('rechaza desglose vacío', () => {
    expect(() => validateRegistro({ ...validBase, desglose: [] })).toThrow(/desglose vacío/);
  });

  it('rechaza descripcionOperacion vacía', () => {
    expect(() => validateRegistro({ ...validBase, descripcionOperacion: '' })).toThrow(/1-500/);
  });

  it('rechaza descripcionOperacion > 500 chars', () => {
    expect(() =>
      validateRegistro({
        ...validBase,
        descripcionOperacion: 'X'.repeat(501),
      }),
    ).toThrow(/1-500/);
  });

  it('rechaza currentHash que no es 64 hex chars', () => {
    expect(() => validateRegistro({ ...validBase, currentHash: 'noHash' })).toThrow(/currentHash/);
  });

  it('rechaza línea con cuota inconsistente (base × tipo ≠ cuota)', () => {
    expect(() =>
      validateRegistro({
        ...validBase,
        desglose: [{ tipoImpositivo: 21, baseImponible: 100, cuotaRepercutida: 99 }],
      }),
    ).toThrow(/no cuadra/);
  });

  it('tolera redondeo céntimo (±0.01) en cuota', () => {
    expect(() =>
      validateRegistro({
        ...validBase,
        desglose: [
          { tipoImpositivo: 21, baseImponible: 33.33, cuotaRepercutida: 7.0 }, // 33.33 × 0.21 = 6.9993 → 7.00 redondeado
        ],
      }),
    ).not.toThrow();
  });
});
