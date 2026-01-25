-- Verify schemas/rag/procedures/search_similar on pg

BEGIN;

SELECT pg_catalog.has_function_privilege('rag.search_similar(uuid, vector, text, int, float)', 'execute');
SELECT pg_catalog.has_function_privilege('rag.search_similar(text, vector, text, int, float)', 'execute');

ROLLBACK;
