-- Revert schemas/rag/procedures/import_collection_json from pg

BEGIN;

DROP FUNCTION IF EXISTS rag.import_collection_json(jsonb, boolean);

COMMIT;
