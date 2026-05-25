import { describe, it, expect } from 'vitest';
import {
  buildTicketBaiXml,
  toTBaiDate,
  getHomologacionEndpoint,
  getProduccionEndpoint,
  TicketBaiValidationError,
  type TicketBaiInvoiceInput,
} from './ticketBaiService';

const validBase: TicketBaiInvoiceInput = {
  territorio: 'BIZKAIA',
  nifEmisor: '12345678Z',
  apellidosNombreEmisor: 'Manuel Laguna',
  serieFactura: 'A',
  numFactura: '0001',
  fechaExpedicion: '25-05-2026',
  receptor: { nif: 'B98765432', apellidosNombre: 'Cliente Vasco SL' },
  descripcionFactura: 'Servicios profesionales',
  lines: [
    {
      descripcion: 'Hora consultoría',
      cantidad: 1,
      importeUnitario: 100,
      importeTotalLinea: 100,
      tipoImpositivo: 21,
    },
  ],
  cuotaIVA: 21,
  importeTotal: 121,
};

describe('toTBaiDate', () => {
  it('convierte YYYY-MM-DD a dd-mm-yyyy', () => {
    expect(toTBaiDate('2026-05-25')).toBe('25-05-2026');
  });

  it('rechaza formato incorrecto', () => {
    expect(() => toTBaiDate('25/05/2026')).toThrow(TicketBaiValidationError);
    expect(() => toTBaiDate('25-05-2026')).toThrow(TicketBaiValidationError);
    expect(() => toTBaiDate('')).toThrow();
  });
});

describe('buildTicketBaiXml', () => {
  it('genera XML válido con namespace TBAI', () => {
    const xml = buildTicketBaiXml(validBase);
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<T:TicketBai xmlns:T="urn:ticketbai:emision">');
    expect(xml).toContain('<IDVersionTBAI>1.2</IDVersionTBAI>');
  });

  it('incluye datos del emisor y serie/numero/fecha', () => {
    const xml = buildTicketBaiXml(validBase);
    expect(xml).toContain('<NIF>12345678Z</NIF>');
    expect(xml).toContain('<SerieFactura>A</SerieFactura>');
    expect(xml).toContain('<NumFactura>0001</NumFactura>');
    expect(xml).toContain('<FechaExpedicionFactura>25-05-2026</FechaExpedicionFactura>');
  });

  it('incluye destinatario si receptor presente', () => {
    const xml = buildTicketBaiXml(validBase);
    expect(xml).toContain('Cliente Vasco SL');
    expect(xml).toContain('B98765432');
  });

  it('omite Destinatarios en factura simplificada (sin receptor)', () => {
    const xml = buildTicketBaiXml({ ...validBase, receptor: null });
    expect(xml).not.toContain('Destinatarios');
  });

  it('renderiza las líneas con cantidad e importes', () => {
    const xml = buildTicketBaiXml(validBase);
    expect(xml).toContain('Hora consultoría');
    expect(xml).toContain('<Cantidad>1</Cantidad>');
    expect(xml).toContain('<ImporteUnitario>100.00</ImporteUnitario>');
    expect(xml).toContain('<TipoImpositivo>21</TipoImpositivo>');
  });

  it('escapa caracteres XML peligrosos', () => {
    const xml = buildTicketBaiXml({
      ...validBase,
      apellidosNombreEmisor: 'Manuel & Asociados <SL>',
    });
    expect(xml).toContain('Manuel &amp; Asociados &lt;SL&gt;');
  });

  it('incluye Territorio en HuellaTBAI', () => {
    expect(buildTicketBaiXml(validBase)).toContain('<Territorio>BIZKAIA</Territorio>');
    expect(buildTicketBaiXml({ ...validBase, territorio: 'GIPUZKOA' })).toContain(
      '<Territorio>GIPUZKOA</Territorio>',
    );
    expect(buildTicketBaiXml({ ...validBase, territorio: 'ARABA' })).toContain(
      '<Territorio>ARABA</Territorio>',
    );
  });

  it('incluye EncadenamientoFacturaAnterior cuando se pasa', () => {
    const xml = buildTicketBaiXml({
      ...validBase,
      facturaAnterior: {
        serie: 'A',
        numero: '0000',
        fechaExpedicion: '24-05-2026',
        huella: 'AbCdEf12345',
      },
    });
    expect(xml).toContain('<EncadenamientoFacturaAnterior>');
    expect(xml).toContain('AbCdEf12345');
  });

  it('rechaza factura sin líneas', () => {
    expect(() => buildTicketBaiXml({ ...validBase, lines: [] })).toThrow(TicketBaiValidationError);
  });

  it('incluye CuotaIVATotal y ImporteTotalFactura', () => {
    const xml = buildTicketBaiXml(validBase);
    expect(xml).toContain('<CuotaIVATotal>21.00</CuotaIVATotal>');
    expect(xml).toContain('<ImporteTotalFactura>121.00</ImporteTotalFactura>');
  });
});

describe('Endpoints AEAT foral', () => {
  it('homologación distinta por territorio', () => {
    expect(getHomologacionEndpoint('BIZKAIA')).toContain('pruesarrtbai.bizkaia.eus');
    expect(getHomologacionEndpoint('GIPUZKOA')).toContain('tbai-prep.egoitza.gipuzkoa.eus');
    expect(getHomologacionEndpoint('ARABA')).toContain('pruebas-ticketbai.araba.eus');
  });

  it('producción distinta por territorio', () => {
    expect(getProduccionEndpoint('BIZKAIA')).toContain('sarrtbai.bizkaia.eus');
    expect(getProduccionEndpoint('GIPUZKOA')).toContain('tbai-z.egoitza.gipuzkoa.eus');
    expect(getProduccionEndpoint('ARABA')).toContain('ticketbai.araba.eus');
  });

  it('producción != homologación', () => {
    for (const t of ['BIZKAIA', 'GIPUZKOA', 'ARABA'] as const) {
      expect(getHomologacionEndpoint(t)).not.toBe(getProduccionEndpoint(t));
    }
  });
});
