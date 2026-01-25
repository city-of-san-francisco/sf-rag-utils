-- Revert schemas/rag/tables/collection_model/table from pg

BEGIN;

DROP TABLE IF EXISTS rag.collection_model;

COMMIT;
