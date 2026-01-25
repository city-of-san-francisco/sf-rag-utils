-- Revert schemas/rag/tables/document/table from pg

BEGIN;

DROP TABLE IF EXISTS rag.document;

COMMIT;
