-- Revert schemas/rag/procedures/export_embeddings_csv from pg

BEGIN;

DROP FUNCTION IF EXISTS rag.export_embeddings_csv(uuid, text);

COMMIT;
