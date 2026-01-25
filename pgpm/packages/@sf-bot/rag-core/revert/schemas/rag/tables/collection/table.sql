-- Revert schemas/rag/tables/collection/table from pg

BEGIN;

DROP TABLE IF EXISTS rag.collection;

COMMIT;
