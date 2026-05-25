-- DOWN para 20260428120000_invoice_surcharge
-- Cada columna se creó con IF NOT EXISTS y también estaba en 20260428095000.
-- Aquí solo deshacemos lo añadido por ESTA migración a tablas que todavía existen.
ALTER TABLE IF EXISTS "invoice_lines" DROP COLUMN IF EXISTS "line_surcharge";
ALTER TABLE IF EXISTS "invoice_lines" DROP COLUMN IF EXISTS "surcharge_rate";
ALTER TABLE IF EXISTS "invoices"      DROP COLUMN IF EXISTS "total_surcharge";
