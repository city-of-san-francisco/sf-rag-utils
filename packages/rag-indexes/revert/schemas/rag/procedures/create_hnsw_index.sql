-- Revert schemas/rag/procedures/create_hnsw_index from pg

BEGIN;

DROP FUNCTION IF EXISTS rag.create_hnsw_index(uuid, text, int, int, text);

COMMIT;
