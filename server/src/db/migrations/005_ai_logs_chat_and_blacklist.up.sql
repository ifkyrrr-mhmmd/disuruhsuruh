-- 005: Ekspansi ai_inference_logs, tabel Chatbot Gen AI (chat_sessions & chat_messages), dan blacklist_contacts

CREATE TABLE IF NOT EXISTS ai_inference_logs (
    id SERIAL PRIMARY KEY,
    order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    stage VARCHAR(24) NOT NULL DEFAULT 'initial',
    model_name VARCHAR(80) NOT NULL,
    input_features JSONB NOT NULL,
    predicted_output NUMERIC(12, 2) NOT NULL DEFAULT 0,
    recommended_price NUMERIC(12, 2),
    breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_fallback BOOLEAN NOT NULL DEFAULT FALSE,
    latency_ms INT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE ai_inference_logs ADD COLUMN IF NOT EXISTS stage VARCHAR(24) NOT NULL DEFAULT 'initial';
ALTER TABLE ai_inference_logs ADD COLUMN IF NOT EXISTS recommended_price NUMERIC(12, 2);
ALTER TABLE ai_inference_logs ADD COLUMN IF NOT EXISTS breakdown JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE ai_inference_logs ALTER COLUMN model_name TYPE VARCHAR(80);

CREATE INDEX IF NOT EXISTS idx_ai_logs_order_id ON ai_inference_logs(order_id);

CREATE TABLE IF NOT EXISTS chat_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_token VARCHAR(64) NOT NULL UNIQUE,
    ip_hash VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_messages (
    id SERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    role VARCHAR(16) NOT NULL CHECK (role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    model_name VARCHAR(80),
    is_fallback BOOLEAN NOT NULL DEFAULT FALSE,
    latency_ms INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages(session_id, created_at ASC);

CREATE TABLE IF NOT EXISTS blacklist_contacts (
    id SERIAL PRIMARY KEY,
    phone_number VARCHAR(20) UNIQUE,
    ip_address VARCHAR(45),
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
