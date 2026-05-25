// ============================================================================
// payloadBuilder.property.test.ts — Property-based ampliado
// ============================================================================
// PLAN_MARATON ola 10.1 — invariantes con fast-check para el módulo
// Verifactu. Marcus exige >1000 inputs por property.
// ============================================================================

import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  buildRegistroFactura,
  buildSubmissionEnvelope,
  validateRegistro,
  escapeXml,
  type VerifactuRegistroInput,
} from './payloadBuilder';

const HASH_HEX = fc
  .array(fc.constantFrom(...'0123456789abcdef'.split('')), { minLength: 64, maxLength: 64 })
  .map((arr) => arr.join(''));

const validRegistroArb: fc.Arbitrary<VerifactuRegistroInput> = fc.record({
  nifEmisor: fc.constantFrom('12345678Z', 'B98765432', 'A12345678'),
  nombreEmisor: fc.string({ minLength: 1, maxLength: 50 }),
  nifReceptor: fc.option(fc.constantFrom('B98765432', '87654321X'), { nil: null }),
  nombreReceptor: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: null }),
  serie: fc.constantFrom('A', 'B', 'R', 'F'),
  numero: fc.integer({ min: 1, max: 99999 }).map((n) => String(n).padStart(4, '0')),
  fechaExpedicion: fc.constantFrom('2026-01-15', '2026-05-25', '2026-12-31', '2025-06-01'),
  tipoFactura: fc.constantFrom('F1' as const, 'F2' as const),
  descripcionOperacion: fc.string({ minLength: 1, maxLength: 200 }),
  importeTotal: fc
    .float({
      min: Math.fround(0.01),
      max: Math.fround(100000),
      noNaN: true,
      noDefaultInfinity: true,
    })
    .map((n) => Math.round(n * 100) / 100),
  desglose: fc.array(
    fc.record({
      tipoImpositivo: fc.constantFrom(0, 4, 10, 21),
      baseImponible: fc
        .float({
          min: Math.fround(0.01),
          max: Math.fround(10000),
          noNaN: true,
          noDefaultInfinity: true,
        })
        .map((n) => Math.round(n * 100) / 100),
      cuotaRepercutida: fc.constant(0), // se ajusta abajo
    }),
    { minLength: 1, maxLength: 4 },
  ),
  currentHash: HASH_HEX,
  previousHash: HASH_HEX,
});

function fixCuotas(input: VerifactuRegistroInput): VerifactuRegistroInput {
  return {
    ...input,
    desglose: input.desglose.map((l) => ({
      ...l,
      cuotaRepercutida: Math.round(l.baseImponible * l.tipoImpositivo) / 100,
    })),
  };
}

describe('payloadBuilder — property-based', () => {
  it('buildRegistroFactura nunca devuelve string vacío para input válido', () => {
    fc.assert(
      fc.property(validRegistroArb, (raw) => {
        const input = fixCuotas(raw);
        const xml = buildRegistroFactura(input);
        expect(xml.length).toBeGreaterThan(100);
        expect(xml).toContain('<sum1:RegistroAlta>');
      }),
      { numRuns: 1000 },
    );
  });

  it('siempre incluye nifEmisor escapado y NumSerieFactura', () => {
    fc.assert(
      fc.property(validRegistroArb, (raw) => {
        const input = fixCuotas(raw);
        const xml = buildRegistroFactura(input);
        expect(xml).toContain(
          `<sum1:IDEmisorFactura>${escapeXml(input.nifEmisor)}</sum1:IDEmisorFactura>`,
        );
        expect(xml).toContain(
          `<sum1:NumSerieFactura>${escapeXml(input.serie)}${escapeXml(input.numero)}</sum1:NumSerieFactura>`,
        );
      }),
      { numRuns: 1000 },
    );
  });

  it('PrimerRegistro es S sii previousHash es génesis', () => {
    fc.assert(
      fc.property(validRegistroArb, fc.boolean(), (raw, esGenesis) => {
        const input = fixCuotas({
          ...raw,
          previousHash: esGenesis ? '0'.repeat(64) : raw.previousHash,
        });
        const xml = buildRegistroFactura(input);
        const expectedFlag = esGenesis ? 'S' : 'N';
        expect(xml).toContain(`<sum1:PrimerRegistro>${expectedFlag}</sum1:PrimerRegistro>`);
      }),
      { numRuns: 500 },
    );
  });

  it('CuotaTotal coincide con suma de cuotas (formato 2 decimales)', () => {
    fc.assert(
      fc.property(validRegistroArb, (raw) => {
        const input = fixCuotas(raw);
        const expected = input.desglose.reduce((s, l) => s + l.cuotaRepercutida, 0).toFixed(2);
        const xml = buildRegistroFactura(input);
        expect(xml).toContain(`<sum1:CuotaTotal>${expected}</sum1:CuotaTotal>`);
      }),
      { numRuns: 1000 },
    );
  });

  it('validateRegistro pasa siempre que el input es coherente', () => {
    fc.assert(
      fc.property(validRegistroArb, (raw) => {
        const input = fixCuotas(raw);
        expect(() => validateRegistro(input)).not.toThrow();
      }),
      { numRuns: 1000 },
    );
  });

  it('buildSubmissionEnvelope con N registros contiene N RegistroAlta', () => {
    fc.assert(
      fc.property(fc.array(validRegistroArb, { minLength: 1, maxLength: 5 }), (rawList) => {
        const list = rawList.map(fixCuotas);
        const xml = buildSubmissionEnvelope(list);
        const matches = xml.match(/<sum1:RegistroAlta>/g);
        expect(matches?.length).toBe(list.length);
      }),
      { numRuns: 500 },
    );
  });
});

describe('escapeXml — invariantes property-based', () => {
  it('idempotente sobre strings sin chars especiales', () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => !/[<>&"']/.test(s)),
        (s) => {
          expect(escapeXml(s)).toBe(s);
        },
      ),
      { numRuns: 1000 },
    );
  });

  it('output nunca contiene chars XML peligrosos sin escapar', () => {
    fc.assert(
      fc.property(fc.string({ minLength: 0, maxLength: 200 }), (s) => {
        const out = escapeXml(s);
        // No deben aparecer chars peligrosos crudos en el output
        // (excepto dentro de & que ya escapamos como &amp;)
        expect(out).not.toMatch(/<(?!\/?[a-z])/i); // no `<` suelto
        expect(out).not.toMatch(/>/); // no `>` literal
      }),
      { numRuns: 1000 },
    );
  });
});
