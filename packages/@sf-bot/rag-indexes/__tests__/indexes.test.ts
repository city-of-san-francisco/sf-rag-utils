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

describe('rag index functions', () => {
  let collectionId: string;
  let modelId: string;
  let testId: string;

  beforeEach(async () => {
    // Generate unique test ID to avoid conflicts between tests
    // (CREATE INDEX is DDL that may not rollback properly with savepoints)
    testId = Math.random().toString(36).substring(2, 10);
    
    // Setup model with unique name
    const modelResult = await pg.query(`
      INSERT INTO rag.embedding_model (name, provider, dimensions)
      VALUES ($1, 'test', 3)
      RETURNING id
    `, [`index-test-model-${testId}`]);
    modelId = modelResult.rows[0].id;

    // Setup collection with unique name
    const collResult = await pg.query(`
      INSERT INTO rag.collection (name) VALUES ($1) RETURNING id
    `, [`index-test-collection-${testId}`]);
    collectionId = collResult.rows[0].id;

    // Link model to collection
    await pg.query(`
      INSERT INTO rag.collection_model (collection_id, model_id, is_default)
      VALUES ($1, $2, true)
    `, [collectionId, modelId]);

    // Add some data for indexing
    const docResult = await pg.query(`
      INSERT INTO rag.document (collection_id, content, content_hash)
      VALUES ($1, 'Test doc', 'sha256:idx')
      RETURNING id
    `, [collectionId]);

    const chunkResult = await pg.query(`
      INSERT INTO rag.chunk (document_id, content, chunk_index)
      VALUES ($1, 'Test chunk', 0)
      RETURNING id
    `, [docResult.rows[0].id]);

    await pg.query(`
      INSERT INTO rag.embedding (chunk_id, model_id, vector)
      VALUES ($1, $2, '[0.1, 0.2, 0.3]')
    `, [chunkResult.rows[0].id, modelId]);
  });

  describe('create_hnsw_index', () => {
    it('should create HNSW index with defaults', async () => {
      const result = await pg.query(`
        SELECT rag.create_hnsw_index($1) as index_name
      `, [collectionId]);

      expect(result.rows[0].index_name).toContain('hnsw');

      // Verify index exists
      const indexResult = await pg.query(`
        SELECT indexname FROM pg_indexes 
        WHERE schemaname = 'rag' AND indexname = $1
      `, [result.rows[0].index_name]);
      expect(indexResult.rows.length).toBe(1);
    });

    it('should create HNSW index with custom parameters', async () => {
      const result = await pg.query(`
        SELECT rag.create_hnsw_index($1, $2, 32, 128, 'l2') as index_name
      `, [collectionId, `index-test-model-${testId}`]);

      expect(result.rows[0].index_name).toContain('hnsw');
    });

    it('should reject invalid distance operator', async () => {
      await expect(pg.query(`
        SELECT rag.create_hnsw_index($1, NULL, 16, 64, 'invalid')
      `, [collectionId])).rejects.toThrow(/Unsupported distance operator/);
    });
  });

  describe('create_ivfflat_index', () => {
    it('should create IVFFlat index with defaults', async () => {
      const result = await pg.query(`
        SELECT rag.create_ivfflat_index($1) as index_name
      `, [collectionId]);

      expect(result.rows[0].index_name).toContain('ivfflat');

      // Verify index exists
      const indexResult = await pg.query(`
        SELECT indexname FROM pg_indexes 
        WHERE schemaname = 'rag' AND indexname = $1
      `, [result.rows[0].index_name]);
      expect(indexResult.rows.length).toBe(1);
    });

    it('should create IVFFlat index with custom lists', async () => {
      const result = await pg.query(`
        SELECT rag.create_ivfflat_index($1, $2, 50, 'ip') as index_name
      `, [collectionId, `index-test-model-${testId}`]);

      expect(result.rows[0].index_name).toContain('ivfflat');
    });
  });

  describe('list_vector_indexes', () => {
    it('should list all vector indexes', async () => {
      // Create an index first
      await pg.query(`SELECT rag.create_hnsw_index($1)`, [collectionId]);

      const result = await pg.query(`
        SELECT * FROM rag.list_vector_indexes()
      `);

      expect(result.rows.length).toBeGreaterThan(0);
      expect(result.rows[0].index_type).toBe('hnsw');
    });

    it('should filter by collection', async () => {
      await pg.query(`SELECT rag.create_hnsw_index($1)`, [collectionId]);

      const result = await pg.query(`
        SELECT * FROM rag.list_vector_indexes($1)
      `, [collectionId]);

      expect(result.rows.length).toBe(1);
    });
  });

  describe('drop_vector_index', () => {
    it('should drop an existing index', async () => {
      const createResult = await pg.query(`
        SELECT rag.create_hnsw_index($1) as index_name
      `, [collectionId]);
      const indexName = createResult.rows[0].index_name;

      const dropResult = await pg.query(`
        SELECT rag.drop_vector_index($1) as success
      `, [indexName]);

      expect(dropResult.rows[0].success).toBe(true);

      // Verify index is gone
      const verifyResult = await pg.query(`
        SELECT indexname FROM pg_indexes 
        WHERE schemaname = 'rag' AND indexname = $1
      `, [indexName]);
      expect(verifyResult.rows.length).toBe(0);
    });

    it('should return true for non-existent index', async () => {
      const result = await pg.query(`
        SELECT rag.drop_vector_index('nonexistent_index') as success
      `);

      expect(result.rows[0].success).toBe(true);
    });
  });
});
