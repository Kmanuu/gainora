import { Router } from 'express';
import { z } from 'zod';
import { register, login, refreshToken } from '../controllers/auth.controller.js';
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

router.post('/register', signupLimiter, validate(registerSchema), register);
router.post('/login', loginLimiter, validate(loginSchema), login);
router.post('/refresh', refreshToken);

export default router;
