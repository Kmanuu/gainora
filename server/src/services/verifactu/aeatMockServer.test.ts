import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { startMockServer, type MockServerHandle } from './aeatMockServer';
import { sendSoap, SoapTransportError } from './soapClient';
import { buildSubmissionEnvelope, type VerifactuRegistroInput } from './payloadBuilder';

const GENESIS = '0'.repeat(64);
const HASH_A = 'a'.repeat(64);

const sampleRegistro: VerifactuRegistroInput = {
  nifEmisor: '12345678Z',
  nombreEmisor: 'Manuel',
  nifReceptor: 'B98765432',
  nombreReceptor: 'Cliente SL',
  serie: 'A',
  numero: '0001',
  fechaExpedicion: '2026-05-25',
  tipoFactura: 'F1',
  descripcionOperacion: 'Servicios',
  importeTotal: 121,
  desglose: [{ tipoImpositivo: 21, baseImponible: 100, cuotaRepercutida: 21 }],
  currentHash: HASH_A,
  previousHash: GENESIS,
};

describe('aeatMockServer + sendSoap integration', () => {
  describe('mode AUTO', () => {
    let mock: MockServerHandle;
    beforeAll(async () => {
      mock = await startMockServer({ mode: 'AUTO' });
    });
    afterAll(async () => {
      await mock.stop();
    });

    it('flujo completo: payload → POST → respuesta Aceptado', async () => {
      const xml = buildSubmissionEnvelope([sampleRegistro]);
      const res = await sendSoap(xml, { endpoint: mock.url });
      expect(res.estadoEnvio).toBe('Correcto');
      expect(res.lines).toHaveLength(1);
      expect(res.lines[0]!.numSerieFactura).toBe('A0001');
      expect(res.lines[0]!.estado).toBe('Aceptado');
      expect(res.csv).toMatch(/^MOCK-/);
    });

    it('múltiples facturas en un envelope', async () => {
      const xml = buildSubmissionEnvelope([
        sampleRegistro,
        { ...sampleRegistro, numero: '0002' },
        { ...sampleRegistro, numero: '0003' },
      ]);
      const res = await sendSoap(xml, { endpoint: mock.url });
      expect(res.lines).toHaveLength(3);
      expect(res.lines.map((l) => l.numSerieFactura)).toEqual(['A0001', 'A0002', 'A0003']);
    });
  });

  describe('mode ALL_REJECTED', () => {
    let mock: MockServerHandle;
    beforeAll(async () => {
      mock = await startMockServer({ mode: 'ALL_REJECTED' });
    });
    afterAll(async () => {
      await mock.stop();
    });

    it('rechaza todas con código 4000', async () => {
      const xml = buildSubmissionEnvelope([sampleRegistro]);
      const res = await sendSoap(xml, { endpoint: mock.url });
      expect(res.estadoEnvio).toBe('Incorrecto');
      expect(res.lines[0]!.estado).toBe('Incorrecto');
      expect(res.lines[0]!.codigoError).toBe('4000');
    });
  });

  describe('mode DOWN', () => {
    let mock: MockServerHandle;
    beforeAll(async () => {
      mock = await startMockServer({ mode: 'DOWN' });
    });
    afterAll(async () => {
      await mock.stop();
    });

    it('500 lanza SoapTransportError', async () => {
      const xml = buildSubmissionEnvelope([sampleRegistro]);
      await expect(sendSoap(xml, { endpoint: mock.url })).rejects.toThrow(SoapTransportError);
    });

    it('SoapTransportError lleva statusCode 500', async () => {
      const xml = buildSubmissionEnvelope([sampleRegistro]);
      try {
        await sendSoap(xml, { endpoint: mock.url });
        expect.fail('Debería haber lanzado');
      } catch (err) {
        expect(err).toBeInstanceOf(SoapTransportError);
        expect((err as SoapTransportError).statusCode).toBe(500);
      }
    });
  });

  describe('payload sin NumSerieFactura', () => {
    let mock: MockServerHandle;
    beforeAll(async () => {
      mock = await startMockServer({ mode: 'AUTO' });
    });
    afterAll(async () => {
      await mock.stop();
    });

    it('400 con XML sin facturas', async () => {
      await expect(sendSoap('<envelope>vacío</envelope>', { endpoint: mock.url })).rejects.toThrow(
        SoapTransportError,
      );
    });
  });

  describe('mode CUSTOM', () => {
    let mock: MockServerHandle;
    beforeAll(async () => {
      mock = await startMockServer({
        mode: 'CUSTOM',
        respondWith: () => ({
          status: 200,
          body: `<?xml version="1.0"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">
  <soapenv:Body>
    <sum:RespuestaRegFactuSistemaFacturacion>
      <sum:EstadoEnvio>ParcialmenteCorrecto</sum:EstadoEnvio>
      <sum:CSV>CUSTOM-TEST</sum:CSV>
    </sum:RespuestaRegFactuSistemaFacturacion>
  </soapenv:Body>
</soapenv:Envelope>`,
        }),
      });
    });
    afterAll(async () => {
      await mock.stop();
    });

    it('usa el respondWith del usuario', async () => {
      const xml = buildSubmissionEnvelope([sampleRegistro]);
      const res = await sendSoap(xml, { endpoint: mock.url });
      expect(res.estadoEnvio).toBe('ParcialmenteCorrecto');
      expect(res.csv).toBe('CUSTOM-TEST');
    });
  });
});
