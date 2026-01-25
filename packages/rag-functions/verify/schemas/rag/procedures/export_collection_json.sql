-- Verify schemas/rag/procedures/export_collection_json on pg

BEGIN;

SELECT pg_catalog.has_function_privilege('rag.export_collection_json(uuid)', 'execute');

ROLLBACK;
