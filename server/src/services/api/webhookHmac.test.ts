import { describe, it, expect } from 'vitest';
import {
  signWebhookPayload,
  verifyWebhookSignature,
  generateWebhookSecret,
  type WebhookPayload,
} from './webhookHmac';

const SECRET = 'whsec_test_super_secret_12345';

function payload(): WebhookPayload {
  return {
    event: 'invoice.paid',
    eventId: 'evt_12345',
    occurredAt: '2026-05-25T14:00:00Z',
    tenantId: 'tenant-1',
    data: { invoiceId: 'inv-42', amount: 1500 },
  };
}

const NOW = new Date('2026-05-25T14:00:00Z');

describe('signWebhookPayload', () => {
  it('genera signature con formato t=...,v1=...', () => {
    const r = signWebhookPayload(payload(), SECRET, NOW);
    expect(r.signature).toMatch(/^t=\d+,v1=[a-f0-9]{64}$/);
  });

  it('mismo payload + secret → misma signature', () => {
    const r1 = signWebhookPayload(payload(), SECRET, NOW);
    const r2 = signWebhookPayload(payload(), SECRET, NOW);
    expect(r1.signature).toBe(r2.signature);
  });

  it('secret distinto → signature distinta', () => {
    const r1 = signWebhookPayload(payload(), SECRET, NOW);
    const r2 = signWebhookPayload(payload(), 'other_secret', NOW);
    expect(r1.signature).not.toBe(r2.signature);
  });

  it('signedPayload es JSON del payload', () => {
    const r = signWebhookPayload(payload(), SECRET, NOW);
    const parsed = JSON.parse(r.signedPayload);
    expect(parsed.event).toBe('invoice.paid');
  });
});

describe('verifyWebhookSignature', () => {
  it('firma válida → valid:true', () => {
    const signed = signWebhookPayload(payload(), SECRET, NOW);
    const r = verifyWebhookSignature(signed.signedPayload, signed.signature, SECRET, {
      now: NOW,
    });
    expect(r.valid).toBe(true);
  });

  it('secret distinto → valid:false', () => {
    const signed = signWebhookPayload(payload(), SECRET, NOW);
    const r = verifyWebhookSignature(signed.signedPayload, signed.signature, 'other', {
      now: NOW,
    });
    expect(r.valid).toBe(false);
    expect(r.reason).toContain('firma incorrecta');
  });

  it('body manipulado → valid:false', () => {
    const signed = signWebhookPayload(payload(), SECRET, NOW);
    const r = verifyWebhookSignature('{"tampered":true}', signed.signature, SECRET, { now: NOW });
    expect(r.valid).toBe(false);
  });

  it('header malformado → valid:false con razón', () => {
    const r = verifyWebhookSignature('{}', 'malformed-header', SECRET, { now: NOW });
    expect(r.valid).toBe(false);
    expect(r.reason).toContain('malformado');
  });

  it('timestamp muy antiguo → valid:false (replay)', () => {
    const oldTime = new Date('2026-05-25T10:00:00Z');
    const signed = signWebhookPayload(payload(), SECRET, oldTime);
    const r = verifyWebhookSignature(signed.signedPayload, signed.signature, SECRET, {
      now: NOW,
    });
    expect(r.valid).toBe(false);
    expect(r.reason).toContain('Timestamp');
  });

  it('dentro de tolerancia 5min → valid', () => {
    const recentTime = new Date('2026-05-25T13:58:00Z'); // 2 min antes
    const signed = signWebhookPayload(payload(), SECRET, recentTime);
    const r = verifyWebhookSignature(signed.signedPayload, signed.signature, SECRET, {
      now: NOW,
    });
    expect(r.valid).toBe(true);
  });

  it('tolerancia personalizable', () => {
    const oldTime = new Date('2026-05-25T13:00:00Z'); // 1h antes
    const signed = signWebhookPayload(payload(), SECRET, oldTime);
    const r = verifyWebhookSignature(signed.signedPayload, signed.signature, SECRET, {
      now: NOW,
      toleranceSeconds: 7200, // 2 horas
    });
    expect(r.valid).toBe(true);
  });
});

describe('generateWebhookSecret', () => {
  it('formato whsec_<64hex>', () => {
    const s = generateWebhookSecret();
    expect(s).toMatch(/^whsec_[a-f0-9]+$/);
  });

  it('cada llamada produce secret distinto', () => {
    expect(generateWebhookSecret()).not.toBe(generateWebhookSecret());
  });
});
