CREATE TABLE IF NOT EXISTS analytics_datasets (
  id BIGSERIAL PRIMARY KEY,
  filename TEXT NOT NULL,
  original_file BYTEA NOT NULL,
  records JSONB NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  archived_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX IF NOT EXISTS analytics_active_filename
  ON analytics_datasets (lower(filename)) WHERE archived_at IS NULL;
