-- Deploy schemas/rag/tables/embedding_model/table to pg
-- made with <3 @ constructive.io

-- requires: schemas/rag/schema

BEGIN;

CREATE TABLE rag.embedding_model (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  provider text NOT NULL,
  dimensions int NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT embedding_model_name_unique UNIQUE (name),
  CONSTRAINT embedding_model_dimensions_positive CHECK (dimensions > 0)
);

COMMENT ON TABLE rag.embedding_model IS 'Embedding model configurations for generating vector embeddings';
COMMENT ON COLUMN rag.embedding_model.name IS 'Unique model identifier (e.g., text-embedding-3-small)';
COMMENT ON COLUMN rag.embedding_model.provider IS 'Model provider (e.g., openai, cohere, anthropic, local)';
COMMENT ON COLUMN rag.embedding_model.dimensions IS 'Vector dimensions for this model';
COMMENT ON COLUMN rag.embedding_model.metadata IS 'Additional model configuration and metadata';

CREATE INDEX embedding_model_provider_idx ON rag.embedding_model (provider);

COMMIT;
