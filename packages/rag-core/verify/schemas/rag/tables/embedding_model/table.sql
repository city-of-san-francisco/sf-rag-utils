-- Verify schemas/rag/tables/embedding_model/table on pg

BEGIN;

SELECT id, name, provider, dimensions, metadata, created_at, updated_at
FROM rag.embedding_model
WHERE false;

ROLLBACK;
