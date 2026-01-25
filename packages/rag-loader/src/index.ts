/**
 * @sf-rag-utils/rag-loader
 *
 * Lazy-loading RAG utilities for fetching and caching chunks from GitHub data repos.
 *
 * @example
 * ```ts
 * import { RAGLoader, loadFromRemote, searchByKeywords } from '@sf-rag-utils/rag-loader';
 *
 * // Create a loader for a specific data repo
 * const loader = new RAGLoader({
 *   baseUrl: 'https://raw.githubusercontent.com/org/repo/main/packages/data'
 * });
 *
 * // Search using keywords
 * const results = await loader.search(['eviction', 'tenant']);
 *
 * // Or use natural language query
 * const results = await loader.query('What are my rights for eviction?');
 *
 * // Load chunks into PostgreSQL
 * import { Pool } from 'pg';
 * const pool = new Pool();
 * await loadFromRemote(loader, pool, collectionId, ['eviction', 'adu']);
 * ```
 */

export { RAGLoader, default } from './loader';
export {
  getCachedKeywords,
  hashContent,
  insertChunksToPostgres,
  isChunkFileLoaded,
  lazyLoadMissingShards,
  loadFromRemote,
  searchByKeywords,
} from './postgres';
export type {
  ChunkFileData,
  ChunkResult,
  InsertResult,
  LazyLoadResult,
  LoaderOptions,
  ManifestData,
  SearchOptions,
  ShardData,
  ShardIndexData,
} from './types';
