import { describe, it, expect } from 'vitest';
import { parseResponse, ResponseParseError } from './responseParser';

const RESPONSE_OK = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">
  <soapenv:Body>
    <sum:RespuestaRegFactuSistemaFacturacion>
      <sum:EstadoEnvio>Correcto</sum:EstadoEnvio>
      <sum:CSV>ABC123XYZ</sum:CSV>
      <sum:TimestampPresentacion>2026-05-25T12:00:00+02:00</sum:TimestampPresentacion>
      <sum:RespuestaLinea>
        <sum:NumSerieFactura>A0001</sum:NumSerieFactura>
        <sum:EstadoRegistro>Aceptado</sum:EstadoRegistro>
      </sum:RespuestaLinea>
    </sum:RespuestaRegFactuSistemaFacturacion>
  </soapenv:Body>
</soapenv:Envelope>`;

const RESPONSE_PARTIAL = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">
  <soapenv:Body>
    <sum:RespuestaRegFactuSistemaFacturacion>
      <sum:EstadoEnvio>ParcialmenteCorrecto</sum:EstadoEnvio>
      <sum:CSV>PARTIAL456</sum:CSV>
      <sum:TimestampPresentacion>2026-05-25T12:01:00+02:00</sum:TimestampPresentacion>
      <sum:RespuestaLinea>
        <sum:NumSerieFactura>A0001</sum:NumSerieFactura>
        <sum:EstadoRegistro>Aceptado</sum:EstadoRegistro>
      </sum:RespuestaLinea>
      <sum:RespuestaLinea>
        <sum:NumSerieFactura>A0002</sum:NumSerieFactura>
        <sum:EstadoRegistro>Incorrecto</sum:EstadoRegistro>
        <sum:CodigoErrorRegistro>1102</sum:CodigoErrorRegistro>
        <sum:DescripcionErrorRegistro>NIF receptor no válido</sum:DescripcionErrorRegistro>
      </sum:RespuestaLinea>
    </sum:RespuestaRegFactuSistemaFacturacion>
  </soapenv:Body>
</soapenv:Envelope>`;

const RESPONSE_REJECTED = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">
  <soapenv:Body>
    <sum:RespuestaRegFactuSistemaFacturacion>
      <sum:EstadoEnvio>Incorrecto</sum:EstadoEnvio>
      <sum:RespuestaLinea>
        <sum:NumSerieFactura>X0001</sum:NumSerieFactura>
        <sum:EstadoRegistro>Incorrecto</sum:EstadoRegistro>
        <sum:CodigoErrorRegistro>4000</sum:CodigoErrorRegistro>
        <sum:DescripcionErrorRegistro>Hash no encadena con anterior</sum:DescripcionErrorRegistro>
      </sum:RespuestaLinea>
    </sum:RespuestaRegFactuSistemaFacturacion>
  </soapenv:Body>
</soapenv:Envelope>`;

describe('parseResponse', () => {
  it('parsea respuesta correcta con 1 factura aceptada', () => {
    const res = parseResponse(RESPONSE_OK);
    expect(res.estadoEnvio).toBe('Correcto');
    expect(res.csv).toBe('ABC123XYZ');
    expect(res.procesadoEn).toBe('2026-05-25T12:00:00+02:00');
    expect(res.lines).toHaveLength(1);
    expect(res.lines[0]!.numSerieFactura).toBe('A0001');
    expect(res.lines[0]!.estado).toBe('Aceptado');
  });

  it('parsea respuesta parcial con factura rechazada y descripción de error', () => {
    const res = parseResponse(RESPONSE_PARTIAL);
    expect(res.estadoEnvio).toBe('ParcialmenteCorrecto');
    expect(res.lines).toHaveLength(2);
    expect(res.lines[1]!.estado).toBe('Incorrecto');
    expect(res.lines[1]!.codigoError).toBe('1102');
    expect(res.lines[1]!.descripcionError).toBe('NIF receptor no válido');
  });

  it('parsea respuesta totalmente rechazada (sin CSV)', () => {
    const res = parseResponse(RESPONSE_REJECTED);
    expect(res.estadoEnvio).toBe('Incorrecto');
    expect(res.csv).toBeNull();
    expect(res.lines).toHaveLength(1);
    expect(res.lines[0]!.codigoError).toBe('4000');
  });

  it('preserva el XML original en rawXml', () => {
    const res = parseResponse(RESPONSE_OK);
    expect(res.rawXml).toBe(RESPONSE_OK);
  });

  it('rechaza XML sin envelope', () => {
    expect(() => parseResponse('<x>no envelope</x>')).toThrow(ResponseParseError);
  });

  it('rechaza string vacío', () => {
    expect(() => parseResponse('')).toThrow(ResponseParseError);
  });

  it('estadoEnvio desconocido devuelve Desconocido', () => {
    const xml = RESPONSE_OK.replace('>Correcto<', '>NoExisteEstado<');
    expect(parseResponse(xml).estadoEnvio).toBe('Desconocido');
  });

  it('estadoRegistro inválido se mapea a Incorrecto', () => {
    const xml = RESPONSE_OK.replace('>Aceptado<', '>FooBar<');
    expect(parseResponse(xml).lines[0]!.estado).toBe('Incorrecto');
  });
});
