-- Verify schemas/rag/procedures/create_hnsw_index on pg

BEGIN;

SELECT pg_catalog.has_function_privilege('rag.create_hnsw_index(uuid, text, int, int, text)', 'execute');

ROLLBACK;
