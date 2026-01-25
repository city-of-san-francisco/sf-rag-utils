-- Deploy extensions/vector to pg
-- made with <3 @ constructive.io

BEGIN;

CREATE EXTENSION IF NOT EXISTS vector;

COMMIT;
