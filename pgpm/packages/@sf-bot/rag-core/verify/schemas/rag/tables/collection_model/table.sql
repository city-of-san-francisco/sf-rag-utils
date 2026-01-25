-- Verify schemas/rag/tables/collection_model/table on pg

BEGIN;

SELECT id, collection_id, model_id, is_default, created_at
FROM rag.collection_model
WHERE false;

ROLLBACK;
