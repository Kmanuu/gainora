import { z } from 'zod';
import dotenv from 'dotenv';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3001),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  CLIENT_URL_PROD: z.string().optional(),
  DATABASE_URL: z.string(),
  JWT_SECRET: z.string().min(16),
  JWT_EXPIRES_IN: z.string().default('15m'),
  REFRESH_TOKEN_EXPIRES_IN: z.string().default('7d'),
  /** API key de Resend para emails transaccionales (bienvenida a waitlist).
   *  Opcional: si no está, los emails se omiten silenciosamente. */
  RESEND_API_KEY: z.string().optional(),
  /** Remitente del email transaccional. Default a sandbox de Resend hasta
   *  que tengamos dominio verificado. */
  RESEND_FROM: z.string().default('Gainora <onboarding@resend.dev>'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.format());
  process.exit(1);
}

export const env = parsed.data;
