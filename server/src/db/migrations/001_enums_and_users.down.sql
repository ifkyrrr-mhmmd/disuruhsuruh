-- Rollback 001: hapus tabel authentications dan users (enum dipertahankan untuk keamanan data legacy)
DROP INDEX IF EXISTS idx_auth_user_id;
DROP TABLE IF EXISTS authentications;
DROP TABLE IF EXISTS users;
