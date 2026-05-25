// k6 — login flow load test.
// Ejecuta 50 VUs durante 1 minuto contra POST /api/auth/login.
//
// El rate limiter de auth dispara a los 10 intentos / 15 min por IP, por
// lo que muchos de los logins fallarán con 429 deliberadamente. La idea
// es comprobar que el rate limit SIRVE (no crashea, devuelve mensaje
// humano) y que el resto del proceso no se ve afectado.

import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 50,
  duration: '1m',
  thresholds: {
    // El propio 429 cuenta como fallo en errors, pero queremos verificar
    // que el cuerpo del 429 tenga el mensaje humano correcto.
    http_req_duration: ['p(95)<500'],
    'checks{type:rate-limited}': ['rate>0.5'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';

export default function () {
  const payload = JSON.stringify({
    email: 'noexiste@gainora.app',
    password: 'wrong',
  });

  const res = http.post(`${BASE_URL}/api/auth/login`, payload, {
    headers: { 'Content-Type': 'application/json' },
  });

  if (res.status === 429) {
    check(
      res,
      {
        'mensaje humano en 429': (r) => r.body.includes('Demasiados intentos'),
      },
      { type: 'rate-limited' },
    );
  } else if (res.status === 401) {
    check(res, { 'login fallido': () => true });
  } else {
    check(res, { 'respuesta esperada': (r) => r.status === 401 || r.status === 429 });
  }

  sleep(0.1);
}
