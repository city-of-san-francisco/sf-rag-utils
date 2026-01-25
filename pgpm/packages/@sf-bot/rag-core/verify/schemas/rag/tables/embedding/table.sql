-- Verify schemas/rag/tables/embedding/table on pg

BEGIN;

SELECT id, chunk_id, model_id, vector, metadata, created_at
FROM rag.embedding
WHERE false;

ROLLBACK;
