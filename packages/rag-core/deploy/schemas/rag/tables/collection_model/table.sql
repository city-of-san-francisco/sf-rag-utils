-- Deploy schemas/rag/tables/collection_model/table to pg
-- made with <3 @ constructive.io

-- requires: schemas/rag/schema
-- requires: schemas/rag/tables/collection/table
-- requires: schemas/rag/tables/embedding_model/table

BEGIN;

CREATE TABLE rag.collection_model (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id uuid NOT NULL,
  model_id uuid NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT collection_model_collection_fkey 
    FOREIGN KEY (collection_id) REFERENCES rag.collection(id) ON DELETE CASCADE,
  CONSTRAINT collection_model_model_fkey 
    FOREIGN KEY (model_id) REFERENCES rag.embedding_model(id) ON DELETE CASCADE,
  CONSTRAINT collection_model_unique UNIQUE (collection_id, model_id)
);

COMMENT ON TABLE rag.collection_model IS 'Links collections to embedding models (many-to-many)';
COMMENT ON COLUMN rag.collection_model.is_default IS 'Whether this is the default model for the collection';

CREATE INDEX collection_model_collection_idx ON rag.collection_model (collection_id);
CREATE INDEX collection_model_model_idx ON rag.collection_model (model_id);

COMMIT;
