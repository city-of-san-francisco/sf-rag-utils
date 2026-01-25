-- Revert schemas/rag/procedures/drop_vector_index from pg

BEGIN;

DROP FUNCTION IF EXISTS rag.list_vector_indexes(uuid);
DROP FUNCTION IF EXISTS rag.drop_vector_index(text);

COMMIT;
