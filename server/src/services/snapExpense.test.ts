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
