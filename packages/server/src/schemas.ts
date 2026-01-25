/**
 * Schema configurations for different environments.
 *
 * These define which PostgreSQL schemas to expose via the GraphQL API.
 * Use the SCHEMAS environment variable to override, or import these
 * constants directly for programmatic configuration.
 */

/**
 * RAG (Retrieval-Augmented Generation) schema.
 * Contains tables for document embeddings with pgvector:
 * - embedding_model: Model configurations
 * - collection: Document collections
 * - collection_model: Collection-model associations
 * - document: Source documents
 * - chunk: Document chunks for embedding
 * - embedding: Vector embeddings
 */
export const RAG_SCHEMAS = ['rag'] as const;

/**
 * Default schemas for development/testing.
 * Uses the RAG schema for this project.
 */
export const DEFAULT_SCHEMAS = ['rag'] as const;

/**
 * Test schemas for CI/unit tests.
 */
export const TEST_SCHEMAS = ['rag'] as const;

export type RagSchema = (typeof RAG_SCHEMAS)[number];
export type DefaultSchema = (typeof DEFAULT_SCHEMAS)[number];
export type TestSchema = (typeof TEST_SCHEMAS)[number];
