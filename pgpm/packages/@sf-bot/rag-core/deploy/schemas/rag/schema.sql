-- Deploy schemas/rag/schema to pg
-- made with <3 @ constructive.io

BEGIN;

CREATE SCHEMA IF NOT EXISTS rag;

COMMENT ON SCHEMA rag IS 'RAG (Retrieval-Augmented Generation) schema for document embeddings with pgvector';

COMMIT;
