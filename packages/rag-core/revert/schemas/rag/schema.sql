-- Revert schemas/rag/schema from pg

BEGIN;

DROP SCHEMA IF EXISTS rag CASCADE;

COMMIT;
