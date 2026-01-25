/**
 * RAG Loader
 *
 * Generic lazy loader for RAG data from GitHub repos.
 * Fetches manifests, shards, and chunks on-demand with caching.
 */

import {
  ChunkFileData,
  ChunkResult,
  LoaderOptions,
  ManifestData,
  SearchOptions,
  ShardData,
  ShardIndexData,
} from './types';

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

/**
 * Lazy loader for RAG databases hosted on GitHub
 */
export class RAGLoader {
  private baseUrl: string;
  private cache: Map<string, CacheEntry<unknown>>;
  private cacheTimeout: number;
  private manifest: ManifestData | null;
  private shardIndex: ShardIndexData | null;

  constructor(options: LoaderOptions) {
    this.baseUrl = options.baseUrl;
    this.cache = new Map();
    this.cacheTimeout = options.cacheTimeout || 15 * 60 * 1000; // 15 minutes
    this.manifest = null;
    this.shardIndex = null;
  }

  /**
   * Get the base URL for raw GitHub content
   */
  getBaseUrl(): string {
    return this.baseUrl;
  }

  /**
   * Fetch with caching
   */
  private async fetchWithCache<T>(url: string): Promise<T> {
    const cached = this.cache.get(url) as CacheEntry<T> | undefined;
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data;
    }

    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch ${url}: ${response.status}`);
    }

    const data = (await response.json()) as T;
    this.cache.set(url, { data, timestamp: Date.now() });
    return data;
  }

  /**
   * Load the manifest
   */
  async loadManifest(): Promise<ManifestData> {
    if (this.manifest) return this.manifest;
    this.manifest = await this.fetchWithCache<ManifestData>(
      `${this.baseUrl}/manifest.json`
    );
    return this.manifest;
  }

  /**
   * Load the shard index
   */
  async loadShardIndex(): Promise<ShardIndexData> {
    if (this.shardIndex) return this.shardIndex;
    this.shardIndex = await this.fetchWithCache<ShardIndexData>(
      `${this.baseUrl}/shards/_index.json`
    );
    return this.shardIndex;
  }

  /**
   * Load a keyword shard
   */
  async loadShard(keyword: string): Promise<ShardData | null> {
    const safeKeyword = keyword.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (safeKeyword.length < 3) return null;

    try {
      return await this.fetchWithCache<ShardData>(
        `${this.baseUrl}/shards/${safeKeyword}.json`
      );
    } catch {
      // Shard doesn't exist for this keyword
      return null;
    }
  }

  /**
   * Load multiple shards in parallel
   */
  async loadShards(keywords: string[]): Promise<ShardData[]> {
    const promises = keywords.map((kw) => this.loadShard(kw));
    const results = await Promise.all(promises);
    return results.filter((r): r is ShardData => r !== null);
  }

  /**
   * Load a chunk file
   */
  async loadChunkFile(chunkFile: string): Promise<ChunkFileData> {
    return await this.fetchWithCache<ChunkFileData>(
      `${this.baseUrl}/chunks/${chunkFile}`
    );
  }

  /**
   * Load a specific chunk by ID
   */
  async loadChunk(
    chunkId: string,
    contentUrl: string
  ): Promise<ChunkFileData['chunks'][string] | null> {
    const [filePath] = contentUrl.split('#');
    const fileName = filePath.replace('chunks/', '');

    const chunkFile = await this.loadChunkFile(fileName);
    return chunkFile.chunks?.[chunkId] || null;
  }

  /**
   * Search for chunks matching keywords (Tier 1 - keyword search)
   */
  async search(
    keywords: string[],
    options: SearchOptions = {}
  ): Promise<ChunkResult[]> {
    const { limit = 10, loadContent = false } = options;

    // Load all relevant shards
    const shards = await this.loadShards(keywords);

    if (shards.length === 0) {
      return [];
    }

    // Merge results from all shards
    const chunkScores = new Map<string, number>();
    const chunkData = new Map<string, ChunkResult>();

    for (const shard of shards) {
      for (const chunk of shard.chunks || []) {
        const existing = chunkScores.get(chunk.id) || 0;
        // Boost score for chunks appearing in multiple shards
        chunkScores.set(chunk.id, existing + chunk.score);

        // Keep the best metadata
        if (
          !chunkData.has(chunk.id) ||
          chunk.score > (chunkData.get(chunk.id)?.score || 0)
        ) {
          chunkData.set(chunk.id, {
            id: chunk.id,
            score: chunk.score,
            preview: chunk.preview,
            content_url: chunk.content_url,
            metadata: chunk.metadata,
          });
        }
      }
    }

    // Sort by combined score
    const ranked: ChunkResult[] = Array.from(chunkScores.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([id, score]) => ({
        ...chunkData.get(id)!,
        id,
        score,
      }));

    // Optionally load full content
    if (loadContent) {
      await Promise.all(
        ranked.map(async (result) => {
          if (result.content_url) {
            const fullChunk = await this.loadChunk(result.id, result.content_url);
            if (fullChunk) {
              result.content = fullChunk.content;
              result.metadata = fullChunk.metadata;
              result.keywords = fullChunk.keywords;
            }
          }
        })
      );
    }

    return ranked;
  }

  /**
   * Tokenize a query string into keywords.
   *
   * Note: No stopword filtering is needed because the shard index
   * already has pre-extracted keywords with stopwords removed during indexing.
   * Adding stopword filtering here would risk mismatches with the indexed keywords.
   */
  tokenize(query: string): string[] {
    return query
      .toLowerCase()
      .split(/\W+/)
      .filter((word) => word.length >= 3);
  }

  /**
   * Search using a natural language query
   */
  async query(
    query: string,
    options: SearchOptions = {}
  ): Promise<ChunkResult[]> {
    const keywords = this.tokenize(query);
    return this.search(keywords, options);
  }

  /**
   * Get database statistics
   */
  async getStats(): Promise<{
    totalChunks: number;
    totalShards: number;
    lastSync: string | null;
    topic: Record<string, unknown>;
    embeddings: Record<string, unknown>;
  }> {
    const manifest = await this.loadManifest();
    const shardIndex = await this.loadShardIndex();

    return {
      totalChunks: manifest.stats?.total_chunks || 0,
      totalShards: shardIndex.total_shards || 0,
      lastSync: manifest.sync?.last_sync || null,
      topic: manifest.topic || {},
      embeddings: manifest.embeddings || {},
    };
  }

  /**
   * Clear the cache
   */
  clearCache(): void {
    this.cache.clear();
    this.manifest = null;
    this.shardIndex = null;
  }

  /**
   * Preload common shards for faster queries
   */
  async preload(keywords: string[] = []): Promise<void> {
    await this.loadManifest();
    await this.loadShardIndex();

    if (keywords.length > 0) {
      await this.loadShards(keywords);
    }
  }

  /**
   * Get unique chunk files referenced by shards for given keywords
   */
  async getChunkFilesForKeywords(keywords: string[]): Promise<Set<string>> {
    const shards = await this.loadShards(keywords);
    const chunkFiles = new Set<string>();

    for (const shard of shards) {
      for (const chunk of shard.chunks || []) {
        if (chunk.content_url) {
          const [filePath] = chunk.content_url.split('#');
          const fileName = filePath.replace('chunks/', '');
          chunkFiles.add(fileName);
        }
      }
    }

    return chunkFiles;
  }
}

export default RAGLoader;
