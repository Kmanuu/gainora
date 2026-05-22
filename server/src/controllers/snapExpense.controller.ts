// ============================================================================
// snapExpense.controller.ts — Endpoint Snap-Gasto (M0.2)
// ============================================================================
// Recibe una imagen (base64) → delega en `snapExpense.ts` → devuelve los
// campos extraídos por la IA para que el frontend los muestre EN UN
// FORMULARIO EDITABLE. El usuario revisa, ajusta si hace falta, y crea
// el gasto con el flujo normal de POST /v1/variable-costs.
// ============================================================================

import { Request, Response } from 'express';
import { z } from 'zod';
import { AppError } from '../middleware/errorHandler.js';
import { extractExpenseFromImage } from '../services/snapExpense.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic']);

// Aceptamos hasta ~6 MB en base64 (≈ 4.5 MB original) — suficiente para
// fotos de móvil escaladas. Si se necesita más, mejor usar storage S3 + URL.
const MAX_BASE64_LENGTH = 6 * 1024 * 1024;

const askSchema = z.object({
  imageBase64: z.string().min(100).max(MAX_BASE64_LENGTH),
  mimeType: z.string(),
});

export async function postSnap(req: Request, res: Response) {
  const parsed = askSchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(400, 'Imagen inválida o demasiado grande. Máximo 4.5 MB.');
  }
  const { imageBase64, mimeType } = parsed.data;
  if (!ALLOWED_MIME.has(mimeType)) {
    throw new AppError(
      400,
      `Formato no soportado. Usa JPG, PNG, WEBP o HEIC. (Recibido: ${mimeType}.)`,
    );
  }
  const result = await extractExpenseFromImage({ imageBase64, mimeType });
  res.json({ success: true, extraction: result.extraction, configured: result.configured });
}
