-- Verify schemas/rag/procedures/export_embeddings_csv on pg

BEGIN;

SELECT pg_catalog.has_function_privilege('rag.export_embeddings_csv(uuid, text)', 'execute');

ROLLBACK;
