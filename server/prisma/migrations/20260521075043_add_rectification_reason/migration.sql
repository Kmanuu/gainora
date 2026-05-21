-- Cierra Hallazgo #5 del audit 303/130 (2026-05-21):
-- antes, todas las rectificativas se aplicaban al Q en que se emitían (issueDate
-- = NOW()). Esto es incorrecto según RD 1619/2012 Art. 15: las rectificativas
-- por error material deben ir al Q de la factura ORIGINAL (puede requerir
-- declaración complementaria si ese Q ya está presentado).
--
-- Solución votada por las 5 visiones (Opción D): el usuario indica el motivo
-- al crear la rectificativa, el sistema asigna el Q según norma.

CREATE TYPE "RectificationReason" AS ENUM (
  'MATERIAL_ERROR',
  'POST_DISCOUNT',
  'POST_PRICE_CHANGE',
  'RETURN',
  'INSOLVENCY'
);

ALTER TABLE "invoices"
  ADD COLUMN "rectification_reason" "RectificationReason";
