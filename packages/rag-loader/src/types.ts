/**
 * RAG Loader Types
 *
 * TypeScript interfaces for lazy-loading RAG data from GitHub repos.
 */

export interface LoaderOptions {
  baseUrl: string;
  cacheTimeout?: number;
}

export interface ChunkResult {
  id: string;
  score: number;
  preview?: string;
  content_url?: string;
  content?: string;
  metadata?: Record<string, unknown>;
  keywords?: string[];
}

export interface ShardData {
  keyword: string;
  chunk_count: number;
  chunks: Array<{
    id: string;
    score: number;
    preview?: string;
    content_url?: string;
    metadata?: Record<string, unknown>;
  }>;
}

export interface ChunkFileData {
  shard_index: number;
  chunks: Record<
    string,
    {
      content: string;
      doc_uri: string;
      keywords: string[];
      metadata: Record<string, unknown>;
      token_count: number;
    }
  >;
}

export interface ManifestData {
  schema_version: string;
  repo_id: string;
  org: string;
  namespace: string;
  stats?: {
    total_chunks: number;
    total_shards: number;
    full_shards_available: number;
    avg_chunk_tokens: number;
  };
  sync?: {
    last_sync: string;
  };
  topic?: Record<string, unknown>;
  embeddings?: Record<string, unknown>;
}

export interface ShardIndexData {
  total_shards: number;
  keywords: string[];
}

export interface SearchOptions {
  limit?: number;
  loadContent?: boolean;
}

export interface InsertResult {
  documents: number;
  chunks: number;
}

export interface LazyLoadResult {
  loaded: number;
  skipped: number;
  filesLoaded: string[];
}
