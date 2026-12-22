import { describe, it, expect, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import type { Request, Response } from 'express';
import { env } from '../config/env.js';
import { requireAuth } from './auth.js';

const claims = { userId: 'u1', tenantId: 't1', role: 'OWNER' };

function run(token: string) {
  const req = { headers: { authorization: `Bearer ${token}` } } as Request;
  const next = vi.fn();
  requireAuth(req, {} as Response, next);
  return { req, next };
}

describe('requireAuth', () => {
  it('acepta un token de acceso', () => {
    const { req, next } = run(jwt.sign(claims, env.JWT_SECRET, { expiresIn: '15m' }));
    expect(next).toHaveBeenCalledOnce();
    expect(req.user?.tenantId).toBe('t1');
  });
  it('rechaza un token de renovación usado como acceso', () => {
    const token = jwt.sign({ ...claims, type: 'refresh' }, env.JWT_SECRET, { expiresIn: '7d' });
    expect(() => run(token)).toThrow('Token inválido o expirado');
  });
  it('rechaza un token firmado con otra clave', () => {
    expect(() => run(jwt.sign(claims, 'otra-clave'))).toThrow('Token inválido o expirado');
  });
});
