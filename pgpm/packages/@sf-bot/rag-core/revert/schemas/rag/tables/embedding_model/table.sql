-- Revert schemas/rag/tables/embedding_model/table from pg

BEGIN;

DROP TABLE IF EXISTS rag.embedding_model;

COMMIT;
