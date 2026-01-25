-- Revert schemas/rag/tables/embedding/table from pg

BEGIN;

DROP TABLE IF EXISTS rag.embedding;

COMMIT;
