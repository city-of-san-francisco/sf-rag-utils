-- Verify schemas/rag/tables/chunk/table on pg

BEGIN;

SELECT id, document_id, content, chunk_index, start_offset, end_offset, token_count, metadata, created_at
FROM rag.chunk
WHERE false;

ROLLBACK;
