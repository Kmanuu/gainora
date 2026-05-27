// ============================================================================
// verifactu.controller.ts — Endpoints de envío Verifactu a AEAT
// ============================================================================

import type { Request, Response } from 'express';
import { z } from 'zod';
import prisma from '../lib/prisma.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  MockVerifactuProvider,
  RealVerifactuProvider,
  type IVerifactuProvider,
} from '../services/verifactu/verifactuClient.js';
import {
  submitInvoiceToVerifactu,
  VerifactuError,
} from '../services/verifactu/verifactuService.js';

// Permite sustituir el provider desde tests.
let providerOverride: IVerifactuProvider | null = null;
export function __setVerifactuProviderForTests(p: IVerifactuProvider | null) {
  providerOverride = p;
}

function resolveProvider(): IVerifactuProvider {
  if (providerOverride) return providerOverride;
  const certBase64 = process.env.VERIFACTU_CERT_P12_BASE64;
  const passphrase = process.env.VERIFACTU_CERT_PASSPHRASE;
  const endpoint = process.env.VERIFACTU_ENDPOINT;
  if (certBase64 && passphrase && endpoint) {
    return new RealVerifactuProvider({
      certP12Base64: certBase64,
      certPassphrase: passphrase,
      endpoint,
    });
  }
  // Sin certificado → mock. La feature está disponible para que el CEO
  // valide el flujo, pero NO se envía nada a AEAT real.
  return new MockVerifactuProvider();
}

const idParam = z.object({ invoiceId: z.string().uuid() });

export async function submitVerifactu(req: Request, res: Response) {
  const { invoiceId } = idParam.parse(req.params);
  const { tenantId } = req.user!;
  const provider = resolveProvider();

  try {
    const { submission, alreadyAccepted } = await submitInvoiceToVerifactu(
      { prisma, provider },
      { tenantId, invoiceId },
    );
    res.json({
      alreadyAccepted,
      submission: {
        id: submission.id,
        status: submission.status,
        responseCode: submission.responseCode,
        responseMessage: submission.responseMessage,
        submittedAt: submission.submittedAt?.toISOString() ?? null,
        acknowledgedAt: submission.acknowledgedAt?.toISOString() ?? null,
      },
      mockMode: provider instanceof MockVerifactuProvider,
    });
  } catch (err) {
    if (err instanceof VerifactuError) {
      const status = err.code === 'INVOICE_NOT_FOUND' ? 404 : 409;
      throw new AppError(status, err.message);
    }
    throw err;
  }
}

export async function listVerifactuSubmissions(req: Request, res: Response) {
  const { invoiceId } = idParam.parse(req.params);
  const { tenantId } = req.user!;
  const submissions = await prisma.verifactuSubmission.findMany({
    where: { invoiceId, tenantId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      status: true,
      attempts: true,
      responseCode: true,
      responseMessage: true,
      submittedAt: true,
      acknowledgedAt: true,
      createdAt: true,
    },
  });
  res.json({ submissions });
}

// Helper para el env (no se usa actualmente pero deja claro que existe).
export const __envHasVerifactuRealConfig = () =>
  Boolean(env.NODE_ENV && process.env.VERIFACTU_CERT_P12_BASE64);
