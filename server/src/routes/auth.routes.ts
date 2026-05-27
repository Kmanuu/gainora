import { Router } from 'express';
import { z } from 'zod';
import {
  register,
  login,
  refreshToken,
  forgotPassword,
  resetPassword,
} from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { loginLimiter, signupLimiter } from '../middleware/rateLimit.js';

const router = Router();

const registerSchema = z.object({
  tenantName: z.string().min(2),
  tenantSlug: z
    .string()
    .min(2)
    .regex(/^[a-z0-9-]+$/),
  email: z.email(),
  password: z.string().min(8),
  fullName: z.string().min(2),
});

const loginSchema = z.object({
  email: z.email(),
  password: z.string(),
});

const forgotSchema = z.object({
  email: z.email(),
});

const resetSchema = z.object({
  token: z.string().min(10),
  password: z.string().min(8),
});

router.post('/register', signupLimiter, validate(registerSchema), register);
router.post('/login', loginLimiter, validate(loginSchema), login);
router.post('/refresh', refreshToken);
// Mismo limiter agresivo que login para frenar enumeración / spam de tokens.
router.post('/forgot-password', loginLimiter, validate(forgotSchema), forgotPassword);
router.post('/reset-password', loginLimiter, validate(resetSchema), resetPassword);

export default router;
