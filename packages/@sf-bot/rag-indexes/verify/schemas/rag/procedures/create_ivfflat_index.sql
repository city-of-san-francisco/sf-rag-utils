-- Verify schemas/rag/procedures/create_ivfflat_index on pg

BEGIN;

SELECT pg_catalog.has_function_privilege('rag.create_ivfflat_index(uuid, text, int, text)', 'execute');

ROLLBACK;
