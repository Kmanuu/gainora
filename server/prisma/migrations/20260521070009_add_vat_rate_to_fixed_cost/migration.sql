-- Hallazgo #1 del audit 303/130 (2026-05-21):
-- antes de esta columna, el cálculo de IVA soportado asumía 21% para
-- TODOS los FixedCost (constante FIXED_VAT_ASSUMED en taxSummaryService).
-- Eso infla el 303 cuando hay gastos al 10% (algunos suministros) o
-- exentos (alquileres Art. 20 LIVA, seguros). Default 21 preserva el
-- comportamiento previo para gastos ya creados.

ALTER TABLE "fixed_costs"
  ADD COLUMN "vat_rate" DECIMAL(5, 2) NOT NULL DEFAULT 21;
