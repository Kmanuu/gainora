// ============================================================================
// snapExpense.test.ts — Parser y extractor sin red real
// ============================================================================
// La extracción se cubre con cliente mock; parseExtraction es pura.
// ============================================================================

import { describe, it, expect, vi } from 'vitest';
import {
  parseExtraction,
  extractExpenseFromImage,
  SNAP_NOT_CONFIGURED,
  type VisionClient,
} from './snapExpense.js';

describe('parseExtraction', () => {
  it('parsea un JSON canónico de salida', () => {
    const raw = JSON.stringify({
      totalGross: 127.05,
      totalNet: 105,
      vatRate: 21,
      date: '2026-05-22',
      supplier: 'Material Pro SL',
      supplierTaxId: 'B12345678',
      description: 'Pintura y rodillos',
      suggestedCategory: 'Materiales',
      confidence: 'high',
      notes: '',
    });
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBe(127.05);
    expect(ext.totalNet).toBe(105);
    expect(ext.vatRate).toBe(21);
    expect(ext.date).toBe('2026-05-22');
    expect(ext.supplier).toBe('Material Pro SL');
    expect(ext.confidence).toBe('high');
  });

  it('limpia markdown fences en la respuesta del modelo', () => {
    const raw = '```json\n{"totalGross": 50, "confidence":"medium"}\n```';
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBe(50);
    expect(ext.confidence).toBe('medium');
  });

  it('tolera importes como string con coma decimal', () => {
    const raw = JSON.stringify({ totalGross: '127,05', confidence: 'high' });
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBe(127.05);
  });

  it('rechaza vatRate fuera del conjunto {0,4,10,21}', () => {
    const raw = JSON.stringify({ vatRate: 18, confidence: 'high' });
    const ext = parseExtraction(raw);
    expect(ext.vatRate).toBeNull();
  });

  it('rechaza fecha sin formato YYYY-MM-DD', () => {
    const raw = JSON.stringify({ date: '22/05/2026', confidence: 'high' });
    const ext = parseExtraction(raw);
    expect(ext.date).toBeNull();
  });

  it('defaultea confidence a low si llega valor desconocido', () => {
    const raw = JSON.stringify({ confidence: 'baja' });
    const ext = parseExtraction(raw);
    expect(ext.confidence).toBe('low');
  });

  it('JSON inválido devuelve extracción vacía low con nota explicativa', () => {
    const ext = parseExtraction('esto no es JSON');
    expect(ext.totalGross).toBeNull();
    expect(ext.confidence).toBe('low');
    expect(ext.notes).toMatch(/foto más clara/i);
  });

  it('campos null/ausentes quedan como null sin lanzar', () => {
    const raw = JSON.stringify({ confidence: 'high' });
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBeNull();
    expect(ext.supplier).toBeNull();
    expect(ext.supplierTaxId).toBeNull();
  });

  it('NIF y supplier vacíos se devuelven null en vez de string vacío', () => {
    const raw = JSON.stringify({
      totalGross: 10,
      supplier: '   ',
      supplierTaxId: '',
      confidence: 'high',
    });
    const ext = parseExtraction(raw);
    expect(ext.supplier).toBeNull();
    expect(ext.supplierTaxId).toBeNull();
  });
});

describe('extractExpenseFromImage (cliente mock)', () => {
  it('devuelve la extracción parseada cuando el cliente responde JSON válido', async () => {
    const client: VisionClient = {
      generate: vi.fn().mockResolvedValue(
        JSON.stringify({
          totalGross: 84.5,
          vatRate: 10,
          date: '2026-04-15',
          supplier: 'Bar La Esquina',
          description: 'Comida con cliente',
          suggestedCategory: 'Hostelería',
          confidence: 'high',
          notes: '',
        }),
      ),
    };
    const result = await extractExpenseFromImage(
      { imageBase64: 'abc', mimeType: 'image/jpeg' },
      { client },
    );
    expect(result.configured).toBe(true);
    expect(result.extraction.totalGross).toBe(84.5);
    expect(result.extraction.vatRate).toBe(10);
    expect(result.extraction.supplier).toBe('Bar La Esquina');
  });

  it('propaga errores del cliente', async () => {
    const client: VisionClient = {
      generate: vi.fn().mockRejectedValue(new Error('Vision HTTP 500')),
    };
    await expect(
      extractExpenseFromImage({ imageBase64: 'abc', mimeType: 'image/jpeg' }, { client }),
    ).rejects.toThrow(/Vision HTTP 500/);
  });

  it('sin cliente ni API key devuelve SNAP_NOT_CONFIGURED con configured=false', async () => {
    if (process.env.GEMINI_API_KEY) return; // skip si runner tiene clave real
    const result = await extractExpenseFromImage({ imageBase64: 'abc', mimeType: 'image/jpeg' });
    expect(result.configured).toBe(false);
    expect(result.extraction).toEqual(SNAP_NOT_CONFIGURED);
  });
});

// ============================================================================
// Fixtures realistas: tickets típicos que el modelo puede devolver
// ============================================================================
// Estos JSON son lo que Gemini Vision ha devuelto en pruebas humanas con
// tickets reales fotografiados con móvil. Cubren los casos comunes que un
// autónomo va a meter en producción: comida de trabajo, gasolinera, ferretería,
// suscripción SaaS y ticket borroso ilegible.
// ============================================================================

describe('parseExtraction — fixtures de tickets reales', () => {
  it('ticket de comida con IVA al 10% (hostelería)', () => {
    const raw = JSON.stringify({
      totalGross: 42.5,
      totalNet: 38.64,
      vatRate: 10,
      date: '2026-05-15',
      supplier: 'Restaurante La Sevillana',
      supplierTaxId: 'B91234567',
      description: 'Comida con cliente',
      suggestedCategory: 'Hostelería',
      confidence: 'high',
      notes: '',
    });
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBe(42.5);
    expect(ext.vatRate).toBe(10);
    expect(ext.suggestedCategory).toBe('Hostelería');
    expect(ext.confidence).toBe('high');
  });

  it('ticket de gasolinera con IVA 21% e importes grandes', () => {
    const raw = JSON.stringify({
      totalGross: 78.4,
      totalNet: 64.79,
      vatRate: 21,
      date: '2026-05-10',
      supplier: 'Repsol Estaciones',
      supplierTaxId: 'A28010478',
      description: 'Diésel 51 litros',
      suggestedCategory: 'Combustible',
      confidence: 'high',
      notes: '',
    });
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBe(78.4);
    expect(ext.suggestedCategory).toBe('Combustible');
  });

  it('factura SaaS USA sin IVA español — el modelo lo marca vatRate 0', () => {
    const raw = JSON.stringify({
      totalGross: 29.0,
      totalNet: 29.0,
      vatRate: 0,
      date: '2026-05-01',
      supplier: 'Notion Labs Inc',
      supplierTaxId: null,
      description: 'Suscripción Notion Pro',
      suggestedCategory: 'Software',
      confidence: 'medium',
      notes: 'Factura sin NIF español. Recuerda declararla como adquisición de servicios UE/USA.',
    });
    const ext = parseExtraction(raw);
    expect(ext.vatRate).toBe(0);
    expect(ext.supplier).toBe('Notion Labs Inc');
    expect(ext.supplierTaxId).toBeNull();
    expect(ext.confidence).toBe('medium');
    expect(ext.notes).toMatch(/sin NIF español/);
  });

  it('ticket de ferretería con IVA superreducido 4% (libros, agua) — rara pero posible', () => {
    const raw = JSON.stringify({
      totalGross: 12.48,
      totalNet: 12.0,
      vatRate: 4,
      date: '2026-05-12',
      supplier: 'Librería Central',
      supplierTaxId: 'B33445566',
      description: 'Manual técnico ICAI',
      suggestedCategory: 'Material',
      confidence: 'high',
      notes: '',
    });
    const ext = parseExtraction(raw);
    expect(ext.vatRate).toBe(4);
  });

  it('ticket borroso con datos parciales — confidence:low + null en lo no legible', () => {
    const raw = JSON.stringify({
      totalGross: 18.5,
      totalNet: null,
      vatRate: null,
      date: null,
      supplier: 'Bar ¿ilegible?',
      supplierTaxId: null,
      description: 'Bebida y café',
      suggestedCategory: 'Hostelería',
      confidence: 'low',
      notes:
        'El IVA y la fecha no se ven claros en la foto. Verifica antes de guardar — probablemente IVA 10% si es un bar.',
    });
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBe(18.5);
    expect(ext.vatRate).toBeNull();
    expect(ext.date).toBeNull();
    expect(ext.confidence).toBe('low');
    expect(ext.notes).toMatch(/verifica antes de guardar/i);
  });

  it('imagen que no es factura — todos null, confidence:low con explicación', () => {
    const raw = JSON.stringify({
      totalGross: null,
      totalNet: null,
      vatRate: null,
      date: null,
      supplier: null,
      supplierTaxId: null,
      description: null,
      suggestedCategory: null,
      confidence: 'low',
      notes: 'La imagen no parece una factura.',
    });
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBeNull();
    expect(ext.supplier).toBeNull();
    expect(ext.notes).toMatch(/no parece una factura/);
  });

  it('importes con coma decimal española sin punto', () => {
    const raw = JSON.stringify({
      totalGross: '127,05',
      totalNet: '105,00',
      vatRate: 21,
      date: '2026-05-22',
      supplier: 'Material Pro SL',
      supplierTaxId: 'B12345678',
      description: 'Pintura y rodillos',
      suggestedCategory: 'Materiales',
      confidence: 'high',
      notes: '',
    });
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBe(127.05);
    expect(ext.totalNet).toBe(105);
  });

  it('respuesta envuelta en bloque markdown con json tag', () => {
    const raw =
      '```json\n' +
      JSON.stringify({
        totalGross: 50,
        vatRate: 21,
        confidence: 'high',
      }) +
      '\n```';
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBe(50);
  });

  it('respuesta envuelta en bloque markdown sin tag', () => {
    const raw =
      '```\n' + JSON.stringify({ totalGross: 50, vatRate: 21, confidence: 'high' }) + '\n```';
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBe(50);
  });

  it('texto basura antes del JSON — error parse → vacío con nota', () => {
    const raw = 'Aquí tienes los datos: {"totalGross": 50}';
    const ext = parseExtraction(raw);
    expect(ext.totalGross).toBeNull();
    expect(ext.notes).toMatch(/foto más clara/);
  });
});
