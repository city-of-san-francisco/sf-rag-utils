-- Verify schemas/rag/procedures/import_collection_json on pg

BEGIN;

SELECT pg_catalog.has_function_privilege('rag.import_collection_json(jsonb, boolean)', 'execute');

ROLLBACK;
