-- DOWN para 20260527100000_add_verifactu_submissions
DROP INDEX IF EXISTS "verifactu_submissions_status_idx";
DROP INDEX IF EXISTS "verifactu_submissions_invoice_id_idx";
DROP INDEX IF EXISTS "verifactu_submissions_tenant_id_idx";
DROP TABLE IF EXISTS "verifactu_submissions" CASCADE;
DROP TYPE IF EXISTS "VerifactuStatus";
