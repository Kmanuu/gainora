import { describe, it, expect, vi } from 'vitest';
import { requireFeature, type ResolvedPlan, type PlanResolver } from './requireFeature';
import type { Request, Response, NextFunction } from 'express';
import type { Plan } from '../../../shared/features';

// requireFeature.ts imports prisma at the top level, but these tests always
// inject a custom planResolver — prisma is never called. Mock it so that
// env.ts does not try to validate DATABASE_URL/JWT_SECRET and call process.exit.
vi.mock('../lib/prisma.js', () => ({ default: {} }));

function mkRes() {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  return { status, json, asResponse: { status } as unknown as Response };
}

function mkReq(): Request {
  return { user: { userId: 'u', tenantId: 't', role: 'OWNER' } } as unknown as Request;
}

function resolver(plan: Plan, active = true): PlanResolver {
  return async () => ({ plan, active }) satisfies ResolvedPlan;
}

describe('requireFeature', () => {
  it('plan FREE: bloquea verifactu-real con 402', async () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('verifactu-real', { planResolver: resolver('FREE') });
    await mw(mkReq(), res.asResponse, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(402);
    expect(next).not.toHaveBeenCalled();
    const body = res.json.mock.calls[0]![0] as { error: { meta: { requiredPlan: string } } };
    expect(body.error.meta.requiredPlan).toBe('PRO');
  });

  it('plan PRO: deja pasar verifactu-real', async () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('verifactu-real', { planResolver: resolver('PRO') });
    await mw(mkReq(), res.asResponse, next as NextFunction);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('plan MAX: deja pasar asesor-mode', async () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('asesor-mode', { planResolver: resolver('MAX') });
    await mw(mkReq(), res.asResponse, next as NextFunction);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('plan PRO: bloquea asesor-mode (solo MAX)', async () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('asesor-mode', { planResolver: resolver('PRO') });
    await mw(mkReq(), res.asResponse, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(402);
    expect(next).not.toHaveBeenCalled();
  });

  it('plan PRO con suscripción suspendida (PAST_DUE): bloquea con SUBSCRIPTION_INACTIVE', async () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('verifactu-real', { planResolver: resolver('PRO', false) });
    await mw(mkReq(), res.asResponse, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(402);
    const body = res.json.mock.calls[0]![0] as { error: { code: string } };
    expect(body.error.code).toBe('SUBSCRIPTION_INACTIVE');
  });

  it('mensaje humano cita el plan requerido y el actual', async () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('verifactu-real', { planResolver: resolver('FREE') });
    await mw(mkReq(), res.asResponse, next as NextFunction);

    const body = res.json.mock.calls[0]![0] as { error: { message: string } };
    expect(body.error.message).toContain('PRO');
    expect(body.error.message).toContain('FREE');
    expect(body.error.message.toLowerCase()).toContain('pricing');
  });

  it('planResolver inyectable', async () => {
    const next = vi.fn();
    const res = mkRes();
    const customResolver = vi.fn(async () => ({ plan: 'MAX' as Plan, active: true }));
    const mw = requireFeature('asesor-mode', { planResolver: customResolver });
    await mw(mkReq(), res.asResponse, next as NextFunction);

    expect(customResolver).toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('código de error es PLAN_UPGRADE_REQUIRED cuando el plan no llega', async () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('verifactu-real', { planResolver: resolver('FREE') });
    await mw(mkReq(), res.asResponse, next as NextFunction);

    const body = res.json.mock.calls[0]![0] as { error: { code: string } };
    expect(body.error.code).toBe('PLAN_UPGRADE_REQUIRED');
  });
});
