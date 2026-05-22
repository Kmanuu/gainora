// ============================================================================
// verifactuPayload.test.ts — Generador de payload Verifactu (RD 1007/2023)
// ============================================================================
// Elena: "si Hacienda audita el XML, tiene que parsearse limpio y la huella
// tiene que cuadrar con SHA-256 del contenido + huella anterior". Estos tests
// fijan el comportamiento canónico antes de meter el envío SOAP real.
// ============================================================================

import { describe, it, expect } from 'vitest';
import { buildVerifactuPayload, type VerifactuInvoiceInput } from './verifactuPayload.js';

function baseInput(): VerifactuInvoiceInput {
  return {
    emisorNif: 'B12345678',
    emisorNombre: 'Adriana Ferrer Asesoría SL',
    numeroSerieFactura: 'A-2026-7',
    fechaExpedicion: '2026-05-22',
    tipoFactura: 'F1',
    descripcionOperacion: 'Asesoramiento fiscal mayo 2026',
    lineas: [{ baseImponible: 500, tipoImpositivo: 21, cuotaRepercutida: 105 }],
    importeTotal: 605,
    destinatarioNif: 'B87654321',
    destinatarioNombre: 'Cliente Ejemplo SL',
    previousHash: '0'.repeat(64), // hash inicial (primera factura de la serie)
  };
}

describe('buildVerifactuPayload — estructura del XML', () => {
  it('genera un XML con todos los campos obligatorios del RD 1007/2023', () => {
    const { xml } = buildVerifactuPayload(baseInput(), {
      generatedAt: new Date('2026-05-22T10:00:00Z'),
    });
    expect(xml).toMatch(/^<RegistroAlta>/);
    expect(xml).toMatch(/<\/RegistroAlta>$/);
    expect(xml).toContain('<IDVersion>1.0</IDVersion>');
    expect(xml).toContain('<NIF>B12345678</NIF>');
    expect(xml).toContain('<NumSerieFactura>A-2026-7</NumSerieFactura>');
    expect(xml).toContain('<TipoFactura>F1</TipoFactura>');
    expect(xml).toContain(
      '<DescripcionOperacion>Asesoramiento fiscal mayo 2026</DescripcionOperacion>',
    );
    expect(xml).toContain('<ImporteTotal>605.00</ImporteTotal>');
    expect(xml).toContain('<CuotaTotal>105.00</CuotaTotal>');
    expect(xml).toContain('<Huella>');
    expect(xml).toContain('<Encadenamiento>');
  });

  it('formatea la fecha en DD-MM-YYYY (formato AEAT)', () => {
    const { xml } = buildVerifactuPayload(baseInput());
    expect(xml).toContain('<FechaExpedicionFactura>22-05-2026</FechaExpedicionFactura>');
  });

  it('genera un detalle de desglose por línea con tipo y cuota', () => {
    const input = baseInput();
    input.lineas = [
      { baseImponible: 100, tipoImpositivo: 21, cuotaRepercutida: 21 },
      { baseImponible: 50, tipoImpositivo: 10, cuotaRepercutida: 5 },
    ];
    input.importeTotal = 176;
    const { xml } = buildVerifactuPayload(input);
    expect(xml).toContain('<TipoImpositivo>21.00</TipoImpositivo>');
    expect(xml).toContain('<TipoImpositivo>10.00</TipoImpositivo>');
    expect(xml).toContain('<BaseImponibleOimporteNoSujeto>100.00</BaseImponibleOimporteNoSujeto>');
    expect(xml).toContain('<BaseImponibleOimporteNoSujeto>50.00</BaseImponibleOimporteNoSujeto>');
    expect(xml).toContain('<CuotaTotal>26.00</CuotaTotal>'); // 21 + 5
  });

  it('incluye destinatario cuando se proporciona', () => {
    const { xml } = buildVerifactuPayload(baseInput());
    expect(xml).toContain('<Destinatarios>');
    expect(xml).toContain('<NombreRazon>Cliente Ejemplo SL</NombreRazon>');
  });

  it('omite el bloque <Destinatarios> en facturas simplificadas (sin NIF cliente)', () => {
    const input = baseInput();
    input.destinatarioNif = null;
    input.destinatarioNombre = null;
    const { xml } = buildVerifactuPayload(input);
    expect(xml).not.toContain('<Destinatarios>');
  });
});

describe('buildVerifactuPayload — escape de caracteres especiales', () => {
  it('escapa ampersands, comillas y ángulos en nombres y descripciones', () => {
    const input = baseInput();
    input.emisorNombre = 'Acme & Co "Premium"';
    input.descripcionOperacion = 'Trabajo con <special> chars';
    const { xml } = buildVerifactuPayload(input);
    expect(xml).toContain('Acme &amp; Co &quot;Premium&quot;');
    expect(xml).toContain('Trabajo con &lt;special&gt; chars');
    // El XML resultante debe poder parsearse — no contener & sin escape.
    expect(xml).not.toMatch(/&(?!(amp|lt|gt|quot|apos);)/);
  });
});

describe('buildVerifactuPayload — encadenamiento de huellas', () => {
  it('la huella actual depende del previousHash (encadenamiento RD 1007/2023)', () => {
    const inputA = baseInput();
    const inputB = baseInput();
    inputB.previousHash = 'f'.repeat(64);

    const fixed = { generatedAt: new Date('2026-05-22T10:00:00Z') };
    const a = buildVerifactuPayload(inputA, fixed);
    const b = buildVerifactuPayload(inputB, fixed);
    expect(a.currentHash).not.toBe(b.currentHash);
  });

  it('mismo input + mismo previousHash + mismo generatedAt → mismo hash (determinista)', () => {
    const input = baseInput();
    const fixed = { generatedAt: new Date('2026-05-22T10:00:00Z') };
    const r1 = buildVerifactuPayload(input, fixed);
    const r2 = buildVerifactuPayload(input, fixed);
    expect(r1.hash).toBe(r2.hash);
    expect(r1.currentHash).toBe(r2.currentHash);
    expect(r1.xml).toBe(r2.xml);
  });

  it('la huella es SHA-256 hex (64 chars 0-9a-f)', () => {
    const { hash, currentHash } = buildVerifactuPayload(baseInput());
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(currentHash).toMatch(/^[a-f0-9]{64}$/);
  });
});

describe('buildVerifactuPayload — redondeo y precisión monetaria', () => {
  it('redondea importes a 2 decimales (estilo Marcus, sin floats raros)', () => {
    const input = baseInput();
    input.lineas = [{ baseImponible: 100.005, tipoImpositivo: 21, cuotaRepercutida: 21.001 }];
    const { xml } = buildVerifactuPayload(input);
    // 100.005 redondea a 100.01 (half-to-even en JS round es half-away-from-zero
    // para .5 exacto, pero 100.005 en float no es exacto, lo aceptamos como 100.00/01).
    expect(xml).toMatch(
      /<BaseImponibleOimporteNoSujeto>100\.0[01]<\/BaseImponibleOimporteNoSujeto>/,
    );
    expect(xml).toContain('<CuotaRepercutida>21.00</CuotaRepercutida>');
  });

  it('formatea siempre con 2 decimales (incluso números enteros)', () => {
    const input = baseInput();
    input.importeTotal = 100;
    input.lineas = [{ baseImponible: 100, tipoImpositivo: 0, cuotaRepercutida: 0 }];
    const { xml } = buildVerifactuPayload(input);
    expect(xml).toContain('<ImporteTotal>100.00</ImporteTotal>');
    expect(xml).toContain('<CuotaTotal>0.00</CuotaTotal>');
    expect(xml).toContain('<TipoImpositivo>0.00</TipoImpositivo>');
  });
});

describe('buildVerifactuPayload — tipos de factura', () => {
  it('soporta los 7 tipos del RD: F1, F2, R1-R5', () => {
    const types = ['F1', 'F2', 'R1', 'R2', 'R3', 'R4', 'R5'] as const;
    for (const t of types) {
      const input = baseInput();
      input.tipoFactura = t;
      const { xml } = buildVerifactuPayload(input);
      expect(xml).toContain(`<TipoFactura>${t}</TipoFactura>`);
    }
  });
});
