-- Verify schemas/rag/tables/document/table on pg

BEGIN;

SELECT id, collection_id, source_uri, source_type, content, content_hash, metadata, status, created_at, updated_at
FROM rag.document
WHERE false;

ROLLBACK;
