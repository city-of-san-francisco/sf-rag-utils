-- Verify data/seed_collection on pg

BEGIN;

SELECT 1/count(*) FROM rag.collection WHERE name = 'sf-docs';

ROLLBACK;
