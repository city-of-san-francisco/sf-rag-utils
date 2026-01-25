-- Revert schemas/rag/procedures/export_collection_json from pg

BEGIN;

DROP FUNCTION IF EXISTS rag.export_collection_json(uuid);

COMMIT;
