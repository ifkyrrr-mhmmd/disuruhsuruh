-- Rollback 005: hapus tabel chatbot dan kolom ekspansi ai_inference_logs v2
DROP INDEX IF EXISTS idx_chat_messages_session;
DROP TABLE IF EXISTS chat_messages;
DROP TABLE IF EXISTS chat_sessions;

DROP INDEX IF EXISTS idx_ai_logs_order_id;
ALTER TABLE ai_inference_logs DROP COLUMN IF EXISTS breakdown;
ALTER TABLE ai_inference_logs DROP COLUMN IF EXISTS recommended_price;
ALTER TABLE ai_inference_logs DROP COLUMN IF EXISTS stage;
