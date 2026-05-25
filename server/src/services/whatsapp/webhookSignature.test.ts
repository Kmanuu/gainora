import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import { verifyWhatsAppSignature, parseIncomingWebhook } from './webhookSignature';

const SECRET = 'test_app_secret_12345';

function signBody(body: string): string {
  const hex = createHmac('sha256', SECRET).update(body).digest('hex');
  return `sha256=${hex}`;
}

describe('verifyWhatsAppSignature', () => {
  it('acepta firma válida', () => {
    const body = '{"entry":[]}';
    const sig = signBody(body);
    expect(verifyWhatsAppSignature(body, sig, SECRET)).toBe(true);
  });

  it('rechaza firma con secret distinto', () => {
    const body = '{"entry":[]}';
    const sig = signBody(body);
    expect(verifyWhatsAppSignature(body, sig, 'otro_secret')).toBe(false);
  });

  it('rechaza body manipulado', () => {
    const body = '{"entry":[]}';
    const sig = signBody(body);
    expect(verifyWhatsAppSignature('{"entry":["tampered"]}', sig, SECRET)).toBe(false);
  });

  it('rechaza sin prefijo sha256=', () => {
    const body = '{}';
    expect(verifyWhatsAppSignature(body, 'abc123', SECRET)).toBe(false);
  });

  it('rechaza header vacío', () => {
    expect(verifyWhatsAppSignature('{}', '', SECRET)).toBe(false);
  });

  it('rechaza secret vacío', () => {
    expect(verifyWhatsAppSignature('{}', 'sha256=' + 'a'.repeat(64), '')).toBe(false);
  });

  it('rechaza firma de longitud incorrecta', () => {
    expect(verifyWhatsAppSignature('{}', 'sha256=abc', SECRET)).toBe(false);
  });
});

describe('parseIncomingWebhook', () => {
  const SAMPLE = {
    entry: [
      {
        changes: [
          {
            value: {
              messages: [
                {
                  id: 'wamid.abc123',
                  from: '34612345678',
                  type: 'text',
                  timestamp: '1716640000',
                  text: { body: 'crea factura a Pedro 1500' },
                },
              ],
            },
          },
        ],
      },
    ],
  };

  it('extrae 1 mensaje text del webhook', () => {
    const r = parseIncomingWebhook(SAMPLE);
    expect(r.kind).toBe('incoming-message');
    expect(r.messages).toHaveLength(1);
    expect(r.messages[0]!.text).toBe('crea factura a Pedro 1500');
    expect(r.messages[0]!.fromPhone).toBe('34612345678');
  });

  it('extrae múltiples mensajes', () => {
    const multi = {
      entry: [
        {
          changes: [
            {
              value: {
                messages: [
                  { id: 'a', from: '34611', type: 'text', text: { body: 'hola' } },
                  { id: 'b', from: '34612', type: 'text', text: { body: 'gracias' } },
                ],
              },
            },
          ],
        },
      ],
    };
    expect(parseIncomingWebhook(multi).messages).toHaveLength(2);
  });

  it('body vacío → unknown', () => {
    expect(parseIncomingWebhook(null).kind).toBe('unknown');
    expect(parseIncomingWebhook({}).kind).toBe('unknown');
  });

  it('estructura inválida → unknown', () => {
    expect(parseIncomingWebhook({ entry: 'not-array' }).kind).toBe('unknown');
  });

  it('mensaje sin id se descarta', () => {
    const bad = {
      entry: [{ changes: [{ value: { messages: [{ from: '34611', type: 'text' }] } }] }],
    };
    expect(parseIncomingWebhook(bad).messages).toHaveLength(0);
  });

  it('tipo image se preserva', () => {
    const img = {
      entry: [
        {
          changes: [
            {
              value: {
                messages: [{ id: 'a', from: '34611', type: 'image' }],
              },
            },
          ],
        },
      ],
    };
    expect(parseIncomingWebhook(img).messages[0]!.type).toBe('image');
  });

  it('tipo desconocido se mapea a "other"', () => {
    const unk = {
      entry: [
        {
          changes: [
            {
              value: {
                messages: [{ id: 'a', from: '34611', type: 'sticker' }],
              },
            },
          ],
        },
      ],
    };
    expect(parseIncomingWebhook(unk).messages[0]!.type).toBe('other');
  });
});
