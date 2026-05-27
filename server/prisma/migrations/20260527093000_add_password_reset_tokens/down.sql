-- DOWN para 20260527093000_add_password_reset_tokens
DROP INDEX IF EXISTS "password_reset_tokens_expires_at_idx";
DROP INDEX IF EXISTS "password_reset_tokens_user_id_idx";
DROP INDEX IF EXISTS "password_reset_tokens_token_hash_key";
DROP TABLE IF EXISTS "password_reset_tokens" CASCADE;
