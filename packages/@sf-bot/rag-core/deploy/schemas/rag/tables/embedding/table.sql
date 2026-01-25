-- Deploy schemas/rag/tables/embedding/table to pg
-- made with <3 @ constructive.io

-- requires: extensions/vector
-- requires: schemas/rag/schema
-- requires: schemas/rag/tables/chunk/table
-- requires: schemas/rag/tables/embedding_model/table

BEGIN;

CREATE TABLE rag.embedding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chunk_id uuid NOT NULL,
  model_id uuid NOT NULL,
  vector vector,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT embedding_chunk_fkey 
    FOREIGN KEY (chunk_id) REFERENCES rag.chunk(id) ON DELETE CASCADE,
  CONSTRAINT embedding_model_fkey 
    FOREIGN KEY (model_id) REFERENCES rag.embedding_model(id) ON DELETE CASCADE,
  CONSTRAINT embedding_chunk_model_unique UNIQUE (chunk_id, model_id)
);

COMMENT ON TABLE rag.embedding IS 'Vector embeddings for document chunks';
COMMENT ON COLUMN rag.embedding.vector IS 'pgvector embedding (dimensions determined by model)';
COMMENT ON COLUMN rag.embedding.metadata IS 'Additional embedding metadata';

CREATE INDEX embedding_chunk_idx ON rag.embedding (chunk_id);
CREATE INDEX embedding_model_idx ON rag.embedding (model_id);

COMMIT;
