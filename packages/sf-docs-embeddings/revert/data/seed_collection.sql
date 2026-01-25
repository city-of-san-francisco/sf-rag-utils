-- Revert data/seed_collection from pg

BEGIN;

-- Remove the SF Docs collection and all related data (cascades to documents, chunks, embeddings)
DELETE FROM rag.collection WHERE name = 'sf-docs';

COMMIT;
