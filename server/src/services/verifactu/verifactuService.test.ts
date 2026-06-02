import type {
  Invoice,
  InvoiceLine,
  Client,
  Tenant,
  InvoiceSeries,
  VerifactuSubmission,
} from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { submitInvoiceToVerifactu, VerifactuError } from './verifactuService';
import {
  MockVerifactuProvider,
  type IVerifactuProvider,
  type SubmissionResult,
} from './verifactuClient';

// ─── Fake Prisma minimal solo con lo que usa verifactuService ─────────────

interface FakeInvoiceWithRelations extends Invoice {
  lines: InvoiceLine[];
  client: Client | null;
  tenant: Tenant;
  series: InvoiceSeries;
}

class FakePrisma {
  invoices: FakeInvoiceWithRelations[] = [];
  submissions: VerifactuSubmission[] = [];

  invoice = {
    findFirst: async ({ where }: { where: { id: string; tenantId: string } }) =>
      this.invoices.find((i) => i.id === where.id && i.tenantId === where.tenantId) ?? null,
  };

  verifactuSubmission = {
    findFirst: async ({ where }: { where: { invoiceId: string; status: 'ACCEPTED' } }) =>
      this.submissions.find((s) => s.invoiceId === where.invoiceId && s.status === where.status) ??
      null,
    create: async ({
      data,
    }: {
      data: Partial<VerifactuSubmission> & { tenantId: string; invoiceId: string };
    }) => {
      const row = {
        id: `sub_${this.submissions.length + 1}`,
        tenantId: data.tenantId,
        invoiceId: data.invoiceId,
        status: data.status ?? 'PENDING',
        attempts: data.attempts ?? 1,
        requestXml: data.requestXml ?? null,
        responseXml: null,
        responseCode: null,
        responseMessage: null,
        submittedAt: null,
        acknowledgedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as VerifactuSubmission;
      this.submissions.push(row);
      return row;
    },
    update: async ({
      where,
      data,
    }: {
      where: { id: string };
      data: Partial<VerifactuSubmission>;
    }) => {
      const idx = this.submissions.findIndex((s) => s.id === where.id);
      if (idx === -1) throw new Error('not found');
      const next = {
        ...this.submissions[idx],
        ...data,
        updatedAt: new Date(),
      } as VerifactuSubmission;
      this.submissions[idx] = next;
      return next;
    },
  };
}

function mkInvoice(overrides: Partial<FakeInvoiceWithRelations> = {}): FakeInvoiceWithRelations {
  const baseTenant: Tenant = {
    id: 't1',
    name: 'Acme SL',
    slug: 'acme',
    taxId: 'B12345674',
    plan: 'STARTER',
    settings: {},
    plannedCapacityHours: 160,
    targetMarginPct: '30' as unknown as Tenant['targetMarginPct'],
    costingMode: 'ABSORPTION',
    reliabilityMinHours: 5,
    taxCriterion: 'ACCRUAL',
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Tenant;
  const baseSeries: InvoiceSeries = {
    id: 's1',
    tenantId: 't1',
    code: 'A',
    name: 'General',
    nextNumber: 8,
    isDefault: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as InvoiceSeries;
  const baseClient: Client = {
    id: 'c1',
    tenantId: 't1',
    name: 'Cliente SA',
    taxId: 'A87654328',
    email: null,
    phone: null,
    notes: null,
    taxRegime: 'NATIONAL',
    hasSurcharge: false,
    isDemo: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  } as Client;
  const baseInvoice: FakeInvoiceWithRelations = {
    id: 'i1',
    tenantId: 't1',
    seriesId: 's1',
    number: 7,
    status: 'ISSUED',
    issueDate: new Date('2026-05-27'),
    dueDate: null,
    contractId: null,
    clientId: 'c1',
    paymentId: null,
    rectifiesInvoiceId: null,
    rectificationReason: null,
    subtotalNet: '1000' as unknown as Invoice['subtotalNet'],
    totalVat: '210' as unknown as Invoice['totalVat'],
    totalIrpf: '0' as unknown as Invoice['totalIrpf'],
    totalSurcharge: '0' as unknown as Invoice['totalSurcharge'],
    totalGross: '1210' as unknown as Invoice['totalGross'],
    notes: 'Servicios mayo 2026',
    previousHash: '0'.repeat(64),
    currentHash: 'a'.repeat(64),
    qrPayload: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    lines: [
      {
        id: 'l1',
        invoiceId: 'i1',
        description: 'Servicios',
        quantity: '1' as unknown as InvoiceLine['quantity'],
        unitPrice: '1000' as unknown as InvoiceLine['unitPrice'],
        vatRate: '21' as unknown as InvoiceLine['vatRate'],
        irpfRate: '0' as unknown as InvoiceLine['irpfRate'],
        surchargeRate: '0' as unknown as InvoiceLine['surchargeRate'],
        discount: '0' as unknown as InvoiceLine['discount'],
        lineNet: '1000' as unknown as InvoiceLine['lineNet'],
        lineSurcharge: '0' as unknown as InvoiceLine['lineSurcharge'],
        lineGross: '1210' as unknown as InvoiceLine['lineGross'],
        position: 0,
      } as InvoiceLine,
    ],
    client: baseClient,
    tenant: baseTenant,
    series: baseSeries,
  } as FakeInvoiceWithRelations;
  return { ...baseInvoice, ...overrides };
}

function asDeps(prisma: FakePrisma, provider: MockVerifactuProvider) {
  return {
    prisma: prisma as unknown as import('@prisma/client').PrismaClient,
    provider,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────

describe('submitInvoiceToVerifactu', () => {
  it('factura no existe → INVOICE_NOT_FOUND', async () => {
    const prisma = new FakePrisma();
    const provider = new MockVerifactuProvider();
    await expect(
      submitInvoiceToVerifactu(asDeps(prisma, provider), { tenantId: 't1', invoiceId: 'fantasma' }),
    ).rejects.toMatchObject({ code: 'INVOICE_NOT_FOUND' });
  });

  it('factura en DRAFT → INVOICE_NOT_ISSUED', async () => {
    const prisma = new FakePrisma();
    prisma.invoices.push(mkInvoice({ status: 'DRAFT' }));
    const provider = new MockVerifactuProvider();
    await expect(
      submitInvoiceToVerifactu(asDeps(prisma, provider), { tenantId: 't1', invoiceId: 'i1' }),
    ).rejects.toMatchObject({ code: 'INVOICE_NOT_ISSUED' });
  });

  it('tenant sin NIF → EMITTER_TAX_ID_MISSING', async () => {
    const prisma = new FakePrisma();
    const inv = mkInvoice();
    inv.tenant = { ...inv.tenant, taxId: null };
    prisma.invoices.push(inv);
    const provider = new MockVerifactuProvider();
    await expect(
      submitInvoiceToVerifactu(asDeps(prisma, provider), { tenantId: 't1', invoiceId: 'i1' }),
    ).rejects.toMatchObject({ code: 'EMITTER_TAX_ID_MISSING' });
  });

  it('mock ACCEPTED: persiste status ACCEPTED + responseCode + XML completo', async () => {
    const prisma = new FakePrisma();
    prisma.invoices.push(mkInvoice());
    const provider = new MockVerifactuProvider();
    const out = await submitInvoiceToVerifactu(asDeps(prisma, provider), {
      tenantId: 't1',
      invoiceId: 'i1',
    });
    expect(out.alreadyAccepted).toBe(false);
    expect(out.submission.status).toBe('ACCEPTED');
    expect(out.submission.responseCode).toBe('00');
    expect(prisma.submissions).toHaveLength(1);
    expect(provider.submissions).toHaveLength(1);
    expect(provider.submissions[0]!.registroXml).toContain('B12345674');
    expect(provider.submissions[0]!.registroXml).toContain('A-000007');
  });

  it('reenvío de factura ya ACCEPTED → alreadyAccepted=true sin volver a llamar al provider', async () => {
    const prisma = new FakePrisma();
    prisma.invoices.push(mkInvoice());
    const provider = new MockVerifactuProvider();
    await submitInvoiceToVerifactu(asDeps(prisma, provider), { tenantId: 't1', invoiceId: 'i1' });
    expect(provider.submissions).toHaveLength(1);

    const second = await submitInvoiceToVerifactu(asDeps(prisma, provider), {
      tenantId: 't1',
      invoiceId: 'i1',
    });
    expect(second.alreadyAccepted).toBe(true);
    expect(provider.submissions).toHaveLength(1); // no se llamó otra vez
  });

  it('provider devuelve REJECTED → status REJECTED persistido', async () => {
    const prisma = new FakePrisma();
    const inv = mkInvoice({ notes: 'FORCE_REJECT marker para test' });
    prisma.invoices.push(inv);
    const provider = new MockVerifactuProvider();
    const out = await submitInvoiceToVerifactu(asDeps(prisma, provider), {
      tenantId: 't1',
      invoiceId: 'i1',
    });
    expect(out.submission.status).toBe('REJECTED');
    expect(out.submission.responseCode).toBe('1102');
  });

  it('provider lanza → status ERROR con mensaje del error', async () => {
    const prisma = new FakePrisma();
    prisma.invoices.push(mkInvoice());
    class Fail implements IVerifactuProvider {
      async submit(_args: { registroXml: string; tenantTaxId: string }): Promise<SubmissionResult> {
        throw new Error('Red AEAT caída');
      }
    }
    const out = await submitInvoiceToVerifactu(
      { prisma: prisma as unknown as import('@prisma/client').PrismaClient, provider: new Fail() },
      { tenantId: 't1', invoiceId: 'i1' },
    );
    expect(out.submission.status).toBe('ERROR');
    expect(out.submission.responseMessage).toContain('Red AEAT caída');
  });

  it('factura rectificativa: invoiceType R1 en el XML', async () => {
    const prisma = new FakePrisma();
    const inv = mkInvoice({ rectifiesInvoiceId: 'i0' });
    prisma.invoices.push(inv);
    const provider = new MockVerifactuProvider();
    await submitInvoiceToVerifactu(asDeps(prisma, provider), { tenantId: 't1', invoiceId: 'i1' });
    expect(provider.submissions[0]!.registroXml).toContain(
      '<sum1:TipoFactura>R1</sum1:TipoFactura>',
    );
  });

  it('VerifactuError es introspectable', () => {
    const e = new VerifactuError('X', 'msg');
    expect(e.code).toBe('X');
    expect(e.name).toBe('VerifactuError');
  });
});
