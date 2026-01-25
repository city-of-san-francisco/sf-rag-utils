-- Revert schemas/rag/tables/chunk/table from pg

BEGIN;

DROP TABLE IF EXISTS rag.chunk;

COMMIT;
