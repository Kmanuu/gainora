import { describe, it, expect, vi } from 'vitest';
import { requireFeature } from './requireFeature';
import type { Request, Response, NextFunction } from 'express';

function mkRes() {
  const json = vi.fn();
  const status = vi.fn(() => ({ json }));
  return { status, json, asResponse: { status } as unknown as Response };
}

function mkReq(plan?: string): Request {
  return {
    user: {
      tenant: {
        settings: plan ? { subscriptionPlan: plan } : {},
      },
    },
  } as unknown as Request;
}

describe('requireFeature', () => {
  it('plan FREE: bloquea verifactu-real con 402', () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('verifactu-real');
    mw(mkReq('FREE'), res.asResponse, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(402);
    expect(next).not.toHaveBeenCalled();
    const body = res.json.mock.calls[0]![0] as { error: { meta: { requiredPlan: string } } };
    expect(body.error.meta.requiredPlan).toBe('PRO');
  });

  it('plan PRO: deja pasar verifactu-real', () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('verifactu-real');
    mw(mkReq('PRO'), res.asResponse, next as NextFunction);

    expect(next).toHaveBeenCalledTimes(1);
    expect(res.status).not.toHaveBeenCalled();
  });

  it('plan MAX: deja pasar asesor-mode', () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('asesor-mode');
    mw(mkReq('MAX'), res.asResponse, next as NextFunction);

    expect(next).toHaveBeenCalledTimes(1);
  });

  it('plan PRO: bloquea asesor-mode (solo MAX)', () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('asesor-mode');
    mw(mkReq('PRO'), res.asResponse, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(402);
    expect(next).not.toHaveBeenCalled();
  });

  it('sin plan en settings: asume FREE', () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('ai-assistant');
    mw(mkReq(), res.asResponse, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(402);
    const body = res.json.mock.calls[0]![0] as { error: { meta: { currentPlan: string } } };
    expect(body.error.meta.currentPlan).toBe('FREE');
  });

  it('plan inválido: asume FREE (defensivo)', () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('ai-assistant');
    mw(mkReq('SUPER_EXTRA_PLAN'), res.asResponse, next as NextFunction);

    expect(res.status).toHaveBeenCalledWith(402);
  });

  it('mensaje humano cita el plan requerido y el actual', () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('verifactu-real');
    mw(mkReq('FREE'), res.asResponse, next as NextFunction);

    const body = res.json.mock.calls[0]![0] as { error: { message: string } };
    expect(body.error.message).toContain('PRO');
    expect(body.error.message).toContain('FREE');
    expect(body.error.message.toLowerCase()).toContain('pricing');
  });

  it('planResolver inyectable', () => {
    const next = vi.fn();
    const res = mkRes();
    const customResolver = vi.fn(() => 'MAX' as const);
    const mw = requireFeature('asesor-mode', { planResolver: customResolver });
    mw(mkReq('FREE'), res.asResponse, next as NextFunction);

    expect(customResolver).toHaveBeenCalled();
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('código de error es PLAN_UPGRADE_REQUIRED', () => {
    const next = vi.fn();
    const res = mkRes();
    const mw = requireFeature('verifactu-real');
    mw(mkReq('FREE'), res.asResponse, next as NextFunction);

    const body = res.json.mock.calls[0]![0] as { error: { code: string } };
    expect(body.error.code).toBe('PLAN_UPGRADE_REQUIRED');
  });
});
