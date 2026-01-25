-- Revert schemas/rag/procedures/search_similar from pg

BEGIN;

DROP FUNCTION IF EXISTS rag.search_similar(text, vector, text, int, float);
DROP FUNCTION IF EXISTS rag.search_similar(uuid, vector, text, int, float);

COMMIT;
