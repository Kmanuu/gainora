-- DOWN para 20260428100000_verifactu_hash_chain
DROP TABLE IF EXISTS "invoice_audit_logs" CASCADE;

-- Las columnas se crearon antes en 20260428095000 con IF NOT EXISTS,
-- así que aquí solo "deshacemos" si están y la tabla invoices todavía
-- existe (puede haber sido borrada por su DOWN).
ALTER TABLE IF EXISTS "invoices" DROP COLUMN IF EXISTS "qr_payload";
ALTER TABLE IF EXISTS "invoices" DROP COLUMN IF EXISTS "current_hash";
ALTER TABLE IF EXISTS "invoices" DROP COLUMN IF EXISTS "previous_hash";

DROP TYPE IF EXISTS "InvoiceAuditAction";
