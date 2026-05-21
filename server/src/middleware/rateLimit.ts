// ============================================================================
// rateLimit.ts — Rate limiting para endpoints públicos sensibles
// ============================================================================
// V0.6 del roadmap maestro. Marcus exige esto como P0: sin rate limiting,
// un atacante con un script destroza la DB (fuerza bruta de login,
// spam de recovery, scraping de signup).
//
// Estrategia: in-memory por instancia (suficiente para 1 servidor). Si en
// el futuro se escala a múltiples instancias, migramos a Redis o pg-boss.
//
// Límites pensados para autónomos reales:
//   - Login: 10 intentos / 15 min por IP (suficiente si olvidaste contraseña).
//   - Signup: 5 cuentas / hora por IP (evita spam masivo).
//   - Recovery: 3 emails / hora por IP (evita spam de tu propio email).
//   - API general autenticada: 600 req / 15 min por usuario (suficiente
//     para uso intenso normal; ataque de scraping queda capado).
// ============================================================================

import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

/** Login y otros endpoints de auth — clave por IP. */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 10,
  message: {
    error: {
      message:
        'Demasiados intentos. Por seguridad, espera 15 minutos antes de volver a intentarlo o recupera tu contraseña.',
      code: 'RATE_LIMITED_LOGIN',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/** Signup — más restrictivo que login porque crea recursos. */
export const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 5,
  message: {
    error: {
      message: 'Demasiadas cuentas creadas desde esta dirección. Inténtalo en una hora.',
      code: 'RATE_LIMITED_SIGNUP',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/** Recovery (forgot password) — limitamos para que el atacante no spamee
 *  el inbox de un usuario inocente. */
export const recoveryLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hora
  max: 3,
  message: {
    error: {
      message:
        'Has solicitado recuperar contraseña varias veces. Revisa tu email; si no ha llegado nada, espera una hora.',
      code: 'RATE_LIMITED_RECOVERY',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/** API autenticada general — generoso para uso normal, capa scrapers. */
export const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 600,
  message: {
    error: {
      message: 'Estás haciendo demasiadas peticiones. Espera un par de minutos.',
      code: 'RATE_LIMITED_API',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
  // Clave por usuario autenticado si existe; si no, por IP (con el helper
  // ipKeyGenerator que normaliza IPv6 a /64 — evita que un atacante use
  // subnets IPv6 para saltarse el límite).
  keyGenerator: (req) => {
    const userId = (req as { user?: { userId?: string } }).user?.userId;
    if (userId) return userId;
    return ipKeyGenerator(req.ip ?? 'anon');
  },
});
