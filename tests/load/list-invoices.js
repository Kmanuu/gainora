// k6 — listado de facturas autenticado.
// Comprueba que GET /api/v1/invoices aguanta carga con paginación.
//
// Si los thresholds rompen, hay N+1 o falta índice en (tenantId, status, issueDate).

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 30,
  duration: '1m',
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';
const USER = __ENV.K6_USER || 'demo@gainora.app';
const PASS = __ENV.K6_PASS || 'demo1234';

function login() {
  const res = http.post(
    `${BASE_URL}/api/auth/login`,
    JSON.stringify({ email: USER, password: PASS }),
    { headers: { 'Content-Type': 'application/json' } },
  );
  if (res.status !== 200) {
    throw new Error(`Login fallido: ${res.status} ${res.body}`);
  }
  return res.json('token');
}

export function setup() {
  const token = login();
  return { token };
}

export default function (data) {
  const res = http.get(`${BASE_URL}/api/v1/invoices?limit=50`, {
    headers: { Authorization: `Bearer ${data.token}` },
  });

  check(res, {
    '200 OK': (r) => r.status === 200,
    'tiene items': (r) => {
      try {
        const body = r.json();
        return Array.isArray(body.items) || Array.isArray(body);
      } catch {
        return false;
      }
    },
  });

  sleep(0.2);
}
