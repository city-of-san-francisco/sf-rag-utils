/**
 * PostgreSQL Utilities for RAG Loader
 *
 * Functions for inserting chunks into PostgreSQL and checking cache state.
 */

import { createHash } from 'crypto';
import { Pool } from 'pg';

import { RAGLoader } from './loader';
import { ChunkFileData, InsertResult, LazyLoadResult } from './types';

/**
 * Generate a content hash for deduplication
 */
export function hashContent(content: string): string {
  return (
    'sha256:' + createHash('sha256').update(content).digest('hex').slice(0, 16)
  );
}

/**
 * Check if a chunk file has already been loaded into the database.
 * Uses the source_uri pattern to identify previously loaded files.
 */
export async function isChunkFileLoaded(
  pool: Pool,
  collectionId: string,
  chunkFileName: string
): Promise<boolean> {
  const result = await pool.query(
    `SELECT 1 FROM rag.document 
     WHERE collection_id = $1 
       AND source_uri LIKE $2
     LIMIT 1`,
    [collectionId, `%chunk-file-${chunkFileName.replace('.json', '')}%`]
  );
  return result.rows.length > 0;
}

/**
 * Get keywords that have cached chunks in the database.
 */
export async function getCachedKeywords(
  pool: Pool,
  collectionId: string
): Promise<Set<string>> {
  const result = await pool.query(
    `SELECT DISTINCT kw
     FROM rag.chunk ch
     JOIN rag.document d ON d.id = ch.document_id,
     LATERAL jsonb_array_elements_text(ch.metadata->'keywords') AS kw
     WHERE d.collection_id = $1`,
    [collectionId]
  );
  return new Set(result.rows.map((r) => r.kw));
}

/**
 * Insert chunks from a ChunkFileData object into PostgreSQL.
 */
export async function insertChunksToPostgres(
  pool: Pool,
  collectionId: string,
  chunkFileName: string,
  data: ChunkFileData,
  namespace: string = 'sf://rag'
): Promise<InsertResult> {
  const documentMap = new Map<
    string,
    {
      chunks: Array<{
        id: string;
        data: ChunkFileData['chunks'][string];
        index: number;
      }>;
    }
  >();

  let chunkIndex = 0;
  for (const [chunkId, chunkData] of Object.entries(data.chunks)) {
    const docUri =
      chunkData.doc_uri ||
      `${namespace}/chunk-file-${chunkFileName.replace('.json', '')}`;

    if (!documentMap.has(docUri)) {
      documentMap.set(docUri, { chunks: [] });
    }

    documentMap.get(docUri)!.chunks.push({
      id: chunkId,
      data: chunkData,
      index: chunkIndex++,
    });
  }

  let documentsInserted = 0;
  let chunksInserted = 0;

  for (const [docUri, docData] of documentMap) {
    const contentHash = hashContent(docUri + '-' + chunkFileName);
    const firstChunk = docData.chunks[0];
    const metadata = firstChunk?.data.metadata || {};

    const docResult = await pool.query(
      `INSERT INTO rag.document (collection_id, source_uri, source_type, content, content_hash, metadata, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (collection_id, content_hash) DO UPDATE SET updated_at = now()
       RETURNING id`,
      [
        collectionId,
        docUri,
        'json',
        `RAG data from ${docUri}`,
        contentHash,
        JSON.stringify(metadata),
        'chunked',
      ]
    );

    const documentId = docResult.rows[0].id;
    documentsInserted++;

    for (const chunk of docData.chunks) {
      await pool.query(
        `INSERT INTO rag.chunk (document_id, content, chunk_index, start_offset, end_offset, token_count, metadata)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (document_id, chunk_index) DO UPDATE SET
           content = EXCLUDED.content,
           metadata = EXCLUDED.metadata`,
        [
          documentId,
          chunk.data.content,
          chunk.index,
          0,
          chunk.data.content.length,
          chunk.data.token_count || 250,
          JSON.stringify({
            chunk_id: chunk.id,
            keywords: chunk.data.keywords,
            source_metadata: chunk.data.metadata,
          }),
        ]
      );
      chunksInserted++;
    }
  }

  return { documents: documentsInserted, chunks: chunksInserted };
}

/**
 * Load chunks from remote GitHub repo for given keywords.
 * Skips chunk files that have already been loaded (idempotent).
 */
export async function loadFromRemote(
  loader: RAGLoader,
  pool: Pool,
  collectionId: string,
  keywords: string[],
  namespace: string = 'sf://rag'
): Promise<LazyLoadResult> {
  console.log(`\nFetching shards for keywords: ${keywords.join(', ')}`);

  // Get unique chunk files referenced by the shards
  const chunkFilesToLoad = await loader.getChunkFilesForKeywords(keywords);

  console.log(`Found ${chunkFilesToLoad.size} unique chunk file(s) to check`);

  let totalChunks = 0;
  const filesLoaded: string[] = [];
  let skipped = 0;

  for (const fileName of chunkFilesToLoad) {
    // Check if already loaded
    const alreadyLoaded = await isChunkFileLoaded(pool, collectionId, fileName);
    if (alreadyLoaded) {
      console.log(`  Skipping ${fileName} (already loaded)`);
      skipped++;
      continue;
    }

    console.log(`  Fetching ${fileName} from GitHub...`);

    try {
      const chunkData = await loader.loadChunkFile(fileName);
      const chunkCount = Object.keys(chunkData.chunks || {}).length;
      console.log(`    Loaded ${chunkCount} chunks from file`);

      const { chunks } = await insertChunksToPostgres(
        pool,
        collectionId,
        fileName,
        chunkData,
        namespace
      );

      totalChunks += chunks;
      filesLoaded.push(fileName);

      console.log(`    Inserted ${chunks} chunks`);
    } catch (err) {
      console.error(`    Error loading ${fileName}:`, err);
    }
  }

  return { loaded: totalChunks, skipped, filesLoaded };
}

/**
 * Lazy load missing shards from GitHub for the given keywords.
 * Only loads shards for keywords that don't have cached chunks.
 */
export async function lazyLoadMissingShards(
  loader: RAGLoader,
  pool: Pool,
  collectionId: string,
  keywords: string[],
  namespace: string = 'sf://rag'
): Promise<LazyLoadResult> {
  const cachedKeywords = await getCachedKeywords(pool, collectionId);

  // Find keywords that don't have any cached chunks
  const missingKeywords = keywords.filter((k) => !cachedKeywords.has(k));

  if (missingKeywords.length === 0) {
    return { loaded: 0, skipped: keywords.length, filesLoaded: [] };
  }

  console.log(`\nLazy loading shards for: ${missingKeywords.join(', ')}`);

  return loadFromRemote(loader, pool, collectionId, missingKeywords, namespace);
}

/**
 * Search chunks by keywords in PostgreSQL.
 * Uses the pre-extracted keywords stored in chunk metadata.
 */
export async function searchByKeywords(
  pool: Pool,
  collectionId: string,
  keywords: string[],
  limit: number = 10
): Promise<
  Array<{
    chunk_id: string;
    document_id: string;
    content: string;
    metadata: Record<string, unknown>;
    match_count: number;
  }>
> {
  const result = await pool.query(
    `SELECT 
       ch.id as chunk_id,
       ch.document_id,
       ch.content,
       ch.metadata,
       (SELECT COUNT(*) 
        FROM jsonb_array_elements_text(ch.metadata->'keywords') kw 
        WHERE kw = ANY($1)) as match_count
     FROM rag.chunk ch
     JOIN rag.document d ON d.id = ch.document_id
     WHERE d.collection_id = $2
       AND ch.metadata->'keywords' ?| $1
     ORDER BY match_count DESC
     LIMIT $3`,
    [keywords, collectionId, limit]
  );

  return result.rows.map((row) => ({
    chunk_id: row.chunk_id,
    document_id: row.document_id,
    content: row.content,
    metadata: row.metadata,
    match_count: parseInt(row.match_count, 10),
  }));
}
