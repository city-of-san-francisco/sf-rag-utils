-- Deploy schemas/rag/tables/document/table to pg
-- made with <3 @ constructive.io

-- requires: schemas/rag/schema
-- requires: schemas/rag/tables/collection/table

BEGIN;

CREATE TABLE rag.document (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL,
  source_uri text,
  source_type text,
  content text NOT NULL,
  content_hash text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT document_collection_fkey 
    FOREIGN KEY (collection_id) REFERENCES rag.collection(id) ON DELETE CASCADE,
  CONSTRAINT document_collection_hash_unique UNIQUE (collection_id, content_hash),
  CONSTRAINT document_status_check CHECK (status IN ('pending', 'chunked', 'embedded', 'error'))
);

COMMENT ON TABLE rag.document IS 'Source documents for RAG processing';
COMMENT ON COLUMN rag.document.source_uri IS 'Original source URI (file path, URL, etc.)';
COMMENT ON COLUMN rag.document.source_type IS 'Document source type (file, url, text, api, etc.)';
COMMENT ON COLUMN rag.document.content IS 'Full document content';
COMMENT ON COLUMN rag.document.content_hash IS 'SHA-256 hash for deduplication';
COMMENT ON COLUMN rag.document.status IS 'Processing status: pending, chunked, embedded, error';

CREATE INDEX document_collection_idx ON rag.document (collection_id);
CREATE INDEX document_status_idx ON rag.document (status);
CREATE INDEX document_content_hash_idx ON rag.document (content_hash);

COMMIT;
