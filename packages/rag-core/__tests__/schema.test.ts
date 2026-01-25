import { getConnections, PgTestClient } from 'pgsql-test';

let db: PgTestClient;
let pg: PgTestClient;
let teardown: () => Promise<void>;

beforeAll(async () => {
  ({ pg, db, teardown } = await getConnections());
});

afterAll(async () => {
  await teardown();
});

beforeEach(async () => {
  await db.beforeEach();
});

afterEach(async () => {
  await db.afterEach();
});

describe('rag schema', () => {
  it('should have rag schema', async () => {
    const result = await pg.query(`
      SELECT 1 FROM pg_namespace WHERE nspname = 'rag'
    `);
    expect(result.rows.length).toBe(1);
  });

  it('should have embedding_model table', async () => {
    const result = await pg.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_schema = 'rag' AND table_name = 'embedding_model'
      ORDER BY ordinal_position
    `);
    expect(result.rows.map((r: { column_name: string }) => r.column_name)).toEqual([
      'id', 'name', 'provider', 'dimensions', 'metadata', 'created_at', 'updated_at'
    ]);
  });

  it('should have collection table', async () => {
    const result = await pg.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_schema = 'rag' AND table_name = 'collection'
      ORDER BY ordinal_position
    `);
    expect(result.rows.map((r: { column_name: string }) => r.column_name)).toEqual([
      'id', 'name', 'description', 'chunk_config', 'metadata', 'created_at', 'updated_at'
    ]);
  });

  it('should have document table', async () => {
    const result = await pg.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_schema = 'rag' AND table_name = 'document'
      ORDER BY ordinal_position
    `);
    expect(result.rows.map((r: { column_name: string }) => r.column_name)).toEqual([
      'id', 'collection_id', 'source_uri', 'source_type', 'content', 'content_hash', 
      'metadata', 'status', 'created_at', 'updated_at'
    ]);
  });

  it('should have chunk table', async () => {
    const result = await pg.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_schema = 'rag' AND table_name = 'chunk'
      ORDER BY ordinal_position
    `);
    expect(result.rows.map((r: { column_name: string }) => r.column_name)).toEqual([
      'id', 'document_id', 'content', 'chunk_index', 'start_offset', 'end_offset', 
      'token_count', 'metadata', 'created_at'
    ]);
  });

  it('should have embedding table with vector column', async () => {
    const result = await pg.query(`
      SELECT column_name, data_type FROM information_schema.columns 
      WHERE table_schema = 'rag' AND table_name = 'embedding'
      ORDER BY ordinal_position
    `);
    expect(result.rows.map((r: { column_name: string }) => r.column_name)).toEqual([
      'id', 'chunk_id', 'model_id', 'vector', 'metadata', 'created_at'
    ]);
    const vectorCol = result.rows.find((r: { column_name: string; data_type: string }) => r.column_name === 'vector');
    expect(vectorCol.data_type).toBe('USER-DEFINED');
  });
});

describe('rag data operations', () => {
  it('should insert and query embedding model', async () => {
    const result = await pg.query(`
      INSERT INTO rag.embedding_model (name, provider, dimensions)
      VALUES ('text-embedding-3-small', 'openai', 1536)
      RETURNING id, name, provider, dimensions
    `);
    expect(result.rows[0].name).toBe('text-embedding-3-small');
    expect(result.rows[0].provider).toBe('openai');
    expect(result.rows[0].dimensions).toBe(1536);
  });

  it('should insert collection with default chunk_config', async () => {
    const result = await pg.query(`
      INSERT INTO rag.collection (name, description)
      VALUES ('test-collection', 'A test collection')
      RETURNING id, name, chunk_config
    `);
    expect(result.rows[0].name).toBe('test-collection');
    expect(result.rows[0].chunk_config).toEqual({
      strategy: 'semantic',
      max_tokens: 512,
      overlap_tokens: 50
    });
  });

  it('should insert document and chunk', async () => {
    // Create collection first
    const collResult = await pg.query(`
      INSERT INTO rag.collection (name) VALUES ('doc-test') RETURNING id
    `);
    const collectionId = collResult.rows[0].id;

    // Insert document
    const docResult = await pg.query(`
      INSERT INTO rag.document (collection_id, content, content_hash)
      VALUES ($1, 'Test document content', 'sha256:abc123')
      RETURNING id, status
    `, [collectionId]);
    expect(docResult.rows[0].status).toBe('pending');
    const documentId = docResult.rows[0].id;

    // Insert chunk
    const chunkResult = await pg.query(`
      INSERT INTO rag.chunk (document_id, content, chunk_index, token_count)
      VALUES ($1, 'Test chunk content', 0, 10)
      RETURNING id, chunk_index
    `, [documentId]);
    expect(chunkResult.rows[0].chunk_index).toBe(0);
  });

  it('should insert embedding with vector', async () => {
    // Setup: model, collection, document, chunk
    const modelResult = await pg.query(`
      INSERT INTO rag.embedding_model (name, provider, dimensions)
      VALUES ('test-model', 'test', 3)
      RETURNING id
    `);
    const modelId = modelResult.rows[0].id;

    const collResult = await pg.query(`
      INSERT INTO rag.collection (name) VALUES ('embed-test') RETURNING id
    `);
    const collectionId = collResult.rows[0].id;

    const docResult = await pg.query(`
      INSERT INTO rag.document (collection_id, content, content_hash)
      VALUES ($1, 'Test', 'sha256:xyz')
      RETURNING id
    `, [collectionId]);
    const documentId = docResult.rows[0].id;

    const chunkResult = await pg.query(`
      INSERT INTO rag.chunk (document_id, content, chunk_index)
      VALUES ($1, 'Test chunk', 0)
      RETURNING id
    `, [documentId]);
    const chunkId = chunkResult.rows[0].id;

    // Insert embedding with vector
    const embedResult = await pg.query(`
      INSERT INTO rag.embedding (chunk_id, model_id, vector)
      VALUES ($1, $2, '[0.1, 0.2, 0.3]')
      RETURNING id, vector
    `, [chunkId, modelId]);
    expect(embedResult.rows[0].vector).toBe('[0.1,0.2,0.3]');
  });

  it('should enforce unique chunk per model constraint', async () => {
    // Setup
    const modelResult = await pg.query(`
      INSERT INTO rag.embedding_model (name, provider, dimensions)
      VALUES ('unique-test-model', 'test', 3)
      RETURNING id
    `);
    const modelId = modelResult.rows[0].id;

    const collResult = await pg.query(`
      INSERT INTO rag.collection (name) VALUES ('unique-test') RETURNING id
    `);
    const collectionId = collResult.rows[0].id;

    const docResult = await pg.query(`
      INSERT INTO rag.document (collection_id, content, content_hash)
      VALUES ($1, 'Test', 'sha256:unique')
      RETURNING id
    `, [collectionId]);
    const documentId = docResult.rows[0].id;

    const chunkResult = await pg.query(`
      INSERT INTO rag.chunk (document_id, content, chunk_index)
      VALUES ($1, 'Test chunk', 0)
      RETURNING id
    `, [documentId]);
    const chunkId = chunkResult.rows[0].id;

    // First embedding should succeed
    await pg.query(`
      INSERT INTO rag.embedding (chunk_id, model_id, vector)
      VALUES ($1, $2, '[0.1, 0.2, 0.3]')
    `, [chunkId, modelId]);

    // Second embedding with same chunk+model should fail
    await expect(pg.query(`
      INSERT INTO rag.embedding (chunk_id, model_id, vector)
      VALUES ($1, $2, '[0.4, 0.5, 0.6]')
    `, [chunkId, modelId])).rejects.toThrow(/unique/i);
  });
});
