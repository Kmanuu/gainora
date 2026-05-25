// k6 — creación de facturas con idempotency key.
// Cada VU crea facturas con keys únicas. Una porción reintentan la misma
// key para verificar que la idempotencia funciona bajo carga.

import http from 'k6/http';
import { check, sleep } from 'k6';
import { uuidv4 } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

export const options = {
  vus: 20,
  duration: '1m',
  thresholds: {
    http_req_duration: ['p(95)<800'],
    http_req_failed: ['rate<0.05'],
    'checks{type:idempotent}': ['rate>0.9'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';
const USER = __ENV.K6_USER || 'demo@gainora.app';
const PASS = __ENV.K6_PASS || 'demo1234';

export function setup() {
  const res = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: USER, password: PASS }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (res.status !== 200) {
    throw new Error(`Login fallido: ${res.status} ${res.body}`);
  }
  // También necesitamos un seriesId y clientId existentes para crear factura.
  const token = res.json('token');
  const clientsRes = http.get(`${BASE_URL}/api/v1/clients`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const seriesRes = http.get(`${BASE_URL}/api/v1/invoices/series`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const clients = clientsRes.json('items') || clientsRes.json() || [];
  const series = seriesRes.json('items') || seriesRes.json() || [];
  if (!clients.length || !series.length) {
    throw new Error('No hay cliente o serie disponible para crear facturas.');
  }
  return { token, clientId: clients[0].id, seriesId: series[0].id };
}

export default function (data) {
  const idemKey = uuidv4();
  const body = JSON.stringify({
    seriesId: data.seriesId,
    clientId: data.clientId,
    issueDate: '2026-05-25',
    lines: [
      {
        description: `Load test ${__VU}-${__ITER}`,
        quantity: 1,
        unitPrice: 100,
        vatRate: 21,
      },
    ],
  });

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.token}`,
    'Idempotency-Key': idemKey,
  };

  const first = http.post(`${BASE_URL}/api/v1/invoices`, body, { headers });
  check(first, { 'primera creación 2xx': (r) => r.status >= 200 && r.status < 300 });

  // Reintento con misma key — debe devolver mismo resultado, NO crear otra.
  const second = http.post(`${BASE_URL}/api/v1/invoices`, body, { headers });
  check(
    second,
    {
      'idempotency devuelve mismo id': () => {
        try {
          return first.json('id') === second.json('id');
        } catch {
          return false;
        }
      },
    },
    { type: 'idempotent' },
  );

  sleep(0.5);
}
