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

describe('rag functions', () => {
  describe('export_collection_json', () => {
    it('should export empty collection', async () => {
      const collResult = await pg.query(`
        INSERT INTO rag.collection (name, description)
        VALUES ('export-test', 'Test collection')
        RETURNING id
      `);
      const collectionId = collResult.rows[0].id;

      const result = await pg.query(`
        SELECT rag.export_collection_json($1) as data
      `, [collectionId]);

      const data = result.rows[0].data;
      expect(data.version).toBe('1.0');
      expect(data.collection.name).toBe('export-test');
      expect(data.documents).toEqual([]);
    });

    it('should export collection with documents and embeddings', async () => {
      // Setup model
      const modelResult = await pg.query(`
        INSERT INTO rag.embedding_model (name, provider, dimensions)
        VALUES ('test-model', 'test', 3)
        RETURNING id
      `);
      const modelId = modelResult.rows[0].id;

      // Setup collection
      const collResult = await pg.query(`
        INSERT INTO rag.collection (name)
        VALUES ('full-export-test')
        RETURNING id
      `);
      const collectionId = collResult.rows[0].id;

      // Link model to collection
      await pg.query(`
        INSERT INTO rag.collection_model (collection_id, model_id)
        VALUES ($1, $2)
      `, [collectionId, modelId]);

      // Add document
      const docResult = await pg.query(`
        INSERT INTO rag.document (collection_id, content, content_hash)
        VALUES ($1, 'Test document', 'sha256:test')
        RETURNING id
      `, [collectionId]);
      const documentId = docResult.rows[0].id;

      // Add chunk
      const chunkResult = await pg.query(`
        INSERT INTO rag.chunk (document_id, content, chunk_index)
        VALUES ($1, 'Test chunk', 0)
        RETURNING id
      `, [documentId]);
      const chunkId = chunkResult.rows[0].id;

      // Add embedding
      await pg.query(`
        INSERT INTO rag.embedding (chunk_id, model_id, vector)
        VALUES ($1, $2, '[0.1, 0.2, 0.3]')
      `, [chunkId, modelId]);

      // Export
      const result = await pg.query(`
        SELECT rag.export_collection_json($1) as data
      `, [collectionId]);

      const data = result.rows[0].data;
      expect(data.models.length).toBe(1);
      expect(data.models[0].name).toBe('test-model');
      expect(data.documents.length).toBe(1);
      expect(data.documents[0].chunks.length).toBe(1);
      expect(data.documents[0].chunks[0].embeddings['test-model']).toBeDefined();
    });
  });

  describe('import_collection_json', () => {
    it('should import collection from JSON', async () => {
      const importData = {
        version: '1.0',
        collection: {
          name: 'imported-collection',
          description: 'Imported test'
        },
        models: [
          { name: 'import-model', provider: 'test', dimensions: 3 }
        ],
        documents: [
          {
            content: 'Imported document',
            content_hash: 'sha256:imported',
            chunks: [
              {
                content: 'Imported chunk',
                index: 0,
                embeddings: {
                  'import-model': '[0.4, 0.5, 0.6]'
                }
              }
            ]
          }
        ]
      };

      const result = await pg.query(`
        SELECT rag.import_collection_json($1::jsonb) as collection_id
      `, [JSON.stringify(importData)]);

      const collectionId = result.rows[0].collection_id;
      expect(collectionId).toBeDefined();

      // Verify collection was created
      const collResult = await pg.query(`
        SELECT name, description FROM rag.collection WHERE id = $1
      `, [collectionId]);
      expect(collResult.rows[0].name).toBe('imported-collection');

      // Verify document was created
      const docResult = await pg.query(`
        SELECT content FROM rag.document WHERE collection_id = $1
      `, [collectionId]);
      expect(docResult.rows[0].content).toBe('Imported document');

      // Verify embedding was created
      const embedResult = await pg.query(`
        SELECT e.vector::text FROM rag.embedding e
        JOIN rag.chunk c ON c.id = e.chunk_id
        JOIN rag.document d ON d.id = c.document_id
        WHERE d.collection_id = $1
      `, [collectionId]);
      expect(embedResult.rows[0].vector).toBe('[0.4,0.5,0.6]');
    });

    it('should reject duplicate collection without overwrite', async () => {
      await pg.query(`
        INSERT INTO rag.collection (name) VALUES ('duplicate-test')
      `);

      const importData = {
        version: '1.0',
        collection: { name: 'duplicate-test' },
        models: [] as { name: string; provider: string; dimensions: number }[],
        documents: [] as { content: string; content_hash: string; chunks: unknown[] }[]
      };

      await expect(pg.query(`
        SELECT rag.import_collection_json($1::jsonb, false)
      `, [JSON.stringify(importData)])).rejects.toThrow(/already exists/);
    });

    it('should overwrite collection when flag is true', async () => {
      await pg.query(`
        INSERT INTO rag.collection (name, description) VALUES ('overwrite-test', 'Original')
      `);

      const importData = {
        version: '1.0',
        collection: { name: 'overwrite-test', description: 'Replaced' },
        models: [] as { name: string; provider: string; dimensions: number }[],
        documents: [] as { content: string; content_hash: string; chunks: unknown[] }[]
      };

      await pg.query(`
        SELECT rag.import_collection_json($1::jsonb, true)
      `, [JSON.stringify(importData)]);

      const result = await pg.query(`
        SELECT description FROM rag.collection WHERE name = 'overwrite-test'
      `);
      expect(result.rows[0].description).toBe('Replaced');
    });
  });

  describe('search_similar', () => {
    it('should search for similar chunks', async () => {
      // Setup
      const modelResult = await pg.query(`
        INSERT INTO rag.embedding_model (name, provider, dimensions)
        VALUES ('search-model', 'test', 3)
        RETURNING id
      `);
      const modelId = modelResult.rows[0].id;

      const collResult = await pg.query(`
        INSERT INTO rag.collection (name) VALUES ('search-test') RETURNING id
      `);
      const collectionId = collResult.rows[0].id;

      await pg.query(`
        INSERT INTO rag.collection_model (collection_id, model_id, is_default)
        VALUES ($1, $2, true)
      `, [collectionId, modelId]);

      const docResult = await pg.query(`
        INSERT INTO rag.document (collection_id, content, content_hash)
        VALUES ($1, 'Doc', 'sha256:search')
        RETURNING id
      `, [collectionId]);
      const documentId = docResult.rows[0].id;

      // Add multiple chunks with different embeddings
      for (let i = 0; i < 3; i++) {
        const chunkResult = await pg.query(`
          INSERT INTO rag.chunk (document_id, content, chunk_index)
          VALUES ($1, $2, $3)
          RETURNING id
        `, [documentId, `Chunk ${i}`, i]);

        await pg.query(`
          INSERT INTO rag.embedding (chunk_id, model_id, vector)
          VALUES ($1, $2, $3)
        `, [chunkResult.rows[0].id, modelId, `[${0.1 * i}, ${0.2 * i}, ${0.3 * i}]`]);
      }

      // Search - explicitly cast to uuid to avoid text overload
      const result = await pg.query(`
        SELECT * FROM rag.search_similar($1::uuid, '[0.1, 0.2, 0.3]'::vector, NULL, 2)
      `, [collectionId]);

      expect(result.rows.length).toBe(2);
      expect(result.rows[0].content).toBeDefined();
      expect(result.rows[0].distance).toBeDefined();
    });

    it('should search by collection name', async () => {
      // Setup
      const modelResult = await pg.query(`
        INSERT INTO rag.embedding_model (name, provider, dimensions)
        VALUES ('name-search-model', 'test', 3)
        RETURNING id
      `);
      const modelId = modelResult.rows[0].id;

      const collResult = await pg.query(`
        INSERT INTO rag.collection (name) VALUES ('named-collection') RETURNING id
      `);
      const collectionId = collResult.rows[0].id;

      await pg.query(`
        INSERT INTO rag.collection_model (collection_id, model_id)
        VALUES ($1, $2)
      `, [collectionId, modelId]);

      const docResult = await pg.query(`
        INSERT INTO rag.document (collection_id, content, content_hash)
        VALUES ($1, 'Doc', 'sha256:named')
        RETURNING id
      `, [collectionId]);

      const chunkResult = await pg.query(`
        INSERT INTO rag.chunk (document_id, content, chunk_index)
        VALUES ($1, 'Named chunk', 0)
        RETURNING id
      `, [docResult.rows[0].id]);

      await pg.query(`
        INSERT INTO rag.embedding (chunk_id, model_id, vector)
        VALUES ($1, $2, '[0.1, 0.2, 0.3]')
      `, [chunkResult.rows[0].id, modelId]);

      // Search by name
      const result = await pg.query(`
        SELECT * FROM rag.search_similar('named-collection', '[0.1, 0.2, 0.3]'::vector)
      `);

      expect(result.rows.length).toBe(1);
      expect(result.rows[0].content).toBe('Named chunk');
    });
  });

  describe('export_embeddings_csv', () => {
    it('should export embeddings in CSV format', async () => {
      // Setup
      const modelResult = await pg.query(`
        INSERT INTO rag.embedding_model (name, provider, dimensions)
        VALUES ('csv-model', 'test', 3)
        RETURNING id
      `);
      const modelId = modelResult.rows[0].id;

      const collResult = await pg.query(`
        INSERT INTO rag.collection (name) VALUES ('csv-test') RETURNING id
      `);
      const collectionId = collResult.rows[0].id;

      const docResult = await pg.query(`
        INSERT INTO rag.document (collection_id, content, content_hash)
        VALUES ($1, 'CSV Doc', 'sha256:csv')
        RETURNING id
      `, [collectionId]);

      const chunkResult = await pg.query(`
        INSERT INTO rag.chunk (document_id, content, chunk_index)
        VALUES ($1, 'CSV chunk', 0)
        RETURNING id
      `, [docResult.rows[0].id]);

      await pg.query(`
        INSERT INTO rag.embedding (chunk_id, model_id, vector)
        VALUES ($1, $2, '[0.7, 0.8, 0.9]')
      `, [chunkResult.rows[0].id, modelId]);

      // Export
      const result = await pg.query(`
        SELECT * FROM rag.export_embeddings_csv($1)
      `, [collectionId]);

      expect(result.rows.length).toBe(1);
      expect(result.rows[0].model_name).toBe('csv-model');
      expect(result.rows[0].content).toBe('CSV chunk');
      expect(result.rows[0].vector_text).toBe('[0.7,0.8,0.9]');
    });
  });
});
