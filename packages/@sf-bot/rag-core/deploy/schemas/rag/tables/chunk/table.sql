-- Deploy schemas/rag/tables/chunk/table to pg
-- made with <3 @ constructive.io

-- requires: schemas/rag/schema
-- requires: schemas/rag/tables/document/table

BEGIN;

CREATE TABLE rag.chunk (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL,
  content text NOT NULL,
  chunk_index int NOT NULL,
  start_offset int,
  end_offset int,
  token_count int,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT chunk_document_fkey 
    FOREIGN KEY (document_id) REFERENCES rag.document(id) ON DELETE CASCADE,
  CONSTRAINT chunk_document_index_unique UNIQUE (document_id, chunk_index),
  CONSTRAINT chunk_index_non_negative CHECK (chunk_index >= 0)
);

COMMENT ON TABLE rag.chunk IS 'Document chunks/segments for embedding';
COMMENT ON COLUMN rag.chunk.content IS 'Chunk text content';
COMMENT ON COLUMN rag.chunk.chunk_index IS 'Sequential index within the document';
COMMENT ON COLUMN rag.chunk.start_offset IS 'Character offset where chunk starts in original document';
COMMENT ON COLUMN rag.chunk.end_offset IS 'Character offset where chunk ends in original document';
COMMENT ON COLUMN rag.chunk.token_count IS 'Number of tokens in this chunk';

CREATE INDEX chunk_document_idx ON rag.chunk (document_id);

COMMIT;
