-- Deploy schemas/rag/tables/collection/table to pg
-- made with <3 @ constructive.io

-- requires: schemas/rag/schema

BEGIN;

CREATE TABLE rag.collection (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  chunk_config jsonb NOT NULL DEFAULT '{"strategy": "semantic", "max_tokens": 512, "overlap_tokens": 50}',
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT collection_name_unique UNIQUE (name)
);

COMMENT ON TABLE rag.collection IS 'Document collections for grouping related documents and their embeddings';
COMMENT ON COLUMN rag.collection.name IS 'Unique collection identifier';
COMMENT ON COLUMN rag.collection.description IS 'Human-readable description of the collection';
COMMENT ON COLUMN rag.collection.chunk_config IS 'Chunking strategy configuration: strategy (semantic|fixed|sentence|paragraph), max_tokens, overlap_tokens';
COMMENT ON COLUMN rag.collection.metadata IS 'Additional collection metadata';

COMMIT;
