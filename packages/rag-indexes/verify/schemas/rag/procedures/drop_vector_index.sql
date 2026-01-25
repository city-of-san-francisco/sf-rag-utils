-- Verify schemas/rag/procedures/drop_vector_index on pg

BEGIN;

SELECT pg_catalog.has_function_privilege('rag.drop_vector_index(text)', 'execute');
SELECT pg_catalog.has_function_privilege('rag.list_vector_indexes(uuid)', 'execute');

ROLLBACK;
