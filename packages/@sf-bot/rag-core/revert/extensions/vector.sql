-- Revert extensions/vector from pg

BEGIN;

DROP EXTENSION IF EXISTS vector;

COMMIT;
