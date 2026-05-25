// ============================================================================
// aeatMockServer.ts — Mock AEAT levantable en tests + dev local
// ============================================================================
// PLAN_MARATON ola 3.2 — Express app que simula la sede AEAT Verifactu.
// Recibe SOAP envelopes, valida estructura mínima y responde con XML
// según el modo configurado:
//   · AUTO: extrae los NumSerieFactura y devuelve Aceptado para todos.
//   · ALL_OK: siempre Correcto.
//   · ALL_REJECTED: siempre Incorrecto con código 4000.
//   · FLAKY: 50% timeout, 50% OK (para tests de retry).
//   · DOWN: siempre 500 Internal Server Error.
//   · CUSTOM: usa el callback `respondWith` para producir la respuesta.
//
// Uso en tests:
//   const { app, stop } = startMockServer({ port: 0, mode: 'AUTO' });
//   const url = `http://localhost:${app.address().port}/aeat-mock`;
//   ... sendSoap(payload, { endpoint: url }) ...
//   await stop();
// ============================================================================

import express, { type Express, type Request, type Response } from 'express';
import type { Server } from 'node:http';
import { escapeXml } from './payloadBuilder.js';

export type MockMode = 'AUTO' | 'ALL_OK' | 'ALL_REJECTED' | 'FLAKY' | 'DOWN' | 'CUSTOM';

export interface MockServerOptions {
  port?: number;
  mode: MockMode;
  /** Solo para mode = CUSTOM */
  respondWith?: (xmlReq: string) => { status: number; body: string };
  /** Solo para mode = FLAKY: probabilidad de fallo */
  failRate?: number;
}

interface FlakyState {
  callCount: number;
}

function extractNumSerie(xml: string): string[] {
  const out: string[] = [];
  const re = /<(?:[a-zA-Z0-9]+:)?NumSerieFactura[^>]*>([^<]*)</g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    out.push(m[1]!.trim());
  }
  return out;
}

export function buildOkResponse(numSeries: string[]): string {
  const lines = numSeries
    .map(
      (s) => `      <sum:RespuestaLinea>
        <sum:NumSerieFactura>${escapeXml(s)}</sum:NumSerieFactura>
        <sum:EstadoRegistro>Aceptado</sum:EstadoRegistro>
      </sum:RespuestaLinea>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">
  <soapenv:Body>
    <sum:RespuestaRegFactuSistemaFacturacion>
      <sum:EstadoEnvio>Correcto</sum:EstadoEnvio>
      <sum:CSV>MOCK-${Math.random().toString(36).slice(2, 10).toUpperCase()}</sum:CSV>
      <sum:TimestampPresentacion>${new Date().toISOString()}</sum:TimestampPresentacion>
${lines}
    </sum:RespuestaRegFactuSistemaFacturacion>
  </soapenv:Body>
</soapenv:Envelope>`;
}

export function buildRejectedResponse(numSeries: string[]): string {
  const lines = numSeries
    .map(
      (s) => `      <sum:RespuestaLinea>
        <sum:NumSerieFactura>${escapeXml(s)}</sum:NumSerieFactura>
        <sum:EstadoRegistro>Incorrecto</sum:EstadoRegistro>
        <sum:CodigoErrorRegistro>4000</sum:CodigoErrorRegistro>
        <sum:DescripcionErrorRegistro>Mock rejected — modo ALL_REJECTED</sum:DescripcionErrorRegistro>
      </sum:RespuestaLinea>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/">
  <soapenv:Body>
    <sum:RespuestaRegFactuSistemaFacturacion>
      <sum:EstadoEnvio>Incorrecto</sum:EstadoEnvio>
${lines}
    </sum:RespuestaRegFactuSistemaFacturacion>
  </soapenv:Body>
</soapenv:Envelope>`;
}

export interface MockServerHandle {
  app: Express;
  server: Server;
  url: string;
  stop: () => Promise<void>;
  reset: () => void;
  /** Estado FLAKY — número de llamadas para tests deterministas. */
  flakyState: FlakyState;
}

export async function startMockServer(opts: MockServerOptions): Promise<MockServerHandle> {
  const app = express();
  app.use(express.text({ type: '*/*', limit: '5mb' }));
  const flakyState: FlakyState = { callCount: 0 };

  app.post('/aeat-mock', (req: Request, res: Response) => {
    const xml = req.body as string;

    if (opts.mode === 'DOWN') {
      res.status(500).send('AEAT en mantenimiento (mock DOWN)');
      return;
    }

    if (opts.mode === 'FLAKY') {
      flakyState.callCount++;
      const failRate = opts.failRate ?? 0.5;
      // Determinista: par fallan, impar pasan (para que retry funcione).
      if (flakyState.callCount % 2 === 1 && Math.random() < failRate) {
        res.status(503).send('Service temporarily unavailable');
        return;
      }
    }

    if (opts.mode === 'CUSTOM' && opts.respondWith) {
      const { status, body } = opts.respondWith(xml);
      res.status(status).type('text/xml').send(body);
      return;
    }

    const numSeries = extractNumSerie(xml);
    if (numSeries.length === 0) {
      res
        .status(400)
        .send('<?xml version="1.0"?><error>No se encontró NumSerieFactura en el envelope</error>');
      return;
    }

    if (opts.mode === 'ALL_REJECTED') {
      res.status(200).type('text/xml').send(buildRejectedResponse(numSeries));
      return;
    }

    res.status(200).type('text/xml').send(buildOkResponse(numSeries));
  });

  const port = opts.port ?? 0;
  const server = await new Promise<Server>((resolve) => {
    const s = app.listen(port, () => resolve(s));
  });
  const addr = server.address();
  const realPort = typeof addr === 'object' && addr !== null ? addr.port : port;
  const url = `http://localhost:${realPort}/aeat-mock`;

  return {
    app,
    server,
    url,
    flakyState,
    reset: () => {
      flakyState.callCount = 0;
    },
    stop: () =>
      new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      }),
  };
}
