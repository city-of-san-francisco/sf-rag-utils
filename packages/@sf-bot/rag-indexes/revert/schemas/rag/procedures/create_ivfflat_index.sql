-- Revert schemas/rag/procedures/create_ivfflat_index from pg

BEGIN;

DROP FUNCTION IF EXISTS rag.create_ivfflat_index(uuid, text, int, text);

COMMIT;
