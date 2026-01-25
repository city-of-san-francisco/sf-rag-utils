-- Verify schemas/rag/tables/collection/table on pg

BEGIN;

SELECT id, name, description, chunk_config, metadata, created_at, updated_at
FROM rag.collection
WHERE false;

ROLLBACK;
