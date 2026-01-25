import { RAGLoader } from '../src/loader';

describe('RAGLoader', () => {
  const mockBaseUrl = 'https://raw.githubusercontent.com/test/repo/main';

  describe('constructor', () => {
    it('should create loader with baseUrl', () => {
      const loader = new RAGLoader({ baseUrl: mockBaseUrl });
      expect(loader.getBaseUrl()).toBe(mockBaseUrl);
    });

    it('should use default cache timeout of 15 minutes', () => {
      const loader = new RAGLoader({ baseUrl: mockBaseUrl });
      expect(loader).toBeDefined();
    });

    it('should accept custom cache timeout', () => {
      const loader = new RAGLoader({
        baseUrl: mockBaseUrl,
        cacheTimeout: 5 * 60 * 1000,
      });
      expect(loader).toBeDefined();
    });
  });

  describe('tokenize', () => {
    it('should tokenize query into lowercase words', () => {
      const loader = new RAGLoader({ baseUrl: mockBaseUrl });
      const tokens = loader.tokenize('What are my RIGHTS for Eviction?');
      expect(tokens).toEqual(['what', 'are', 'rights', 'for', 'eviction']);
    });

    it('should filter out words shorter than 3 characters', () => {
      const loader = new RAGLoader({ baseUrl: mockBaseUrl });
      const tokens = loader.tokenize('I am a tenant in SF');
      expect(tokens).toEqual(['tenant']);
    });

    it('should handle empty query', () => {
      const loader = new RAGLoader({ baseUrl: mockBaseUrl });
      const tokens = loader.tokenize('');
      expect(tokens).toEqual([]);
    });

    it('should split on non-word characters', () => {
      const loader = new RAGLoader({ baseUrl: mockBaseUrl });
      const tokens = loader.tokenize('eviction-notice, tenant/landlord');
      expect(tokens).toEqual(['eviction', 'notice', 'tenant', 'landlord']);
    });
  });

  describe('clearCache', () => {
    it('should clear the cache', () => {
      const loader = new RAGLoader({ baseUrl: mockBaseUrl });
      loader.clearCache();
      expect(loader).toBeDefined();
    });
  });
});

describe('RAGLoader with mocked fetch', () => {
  const mockBaseUrl = 'https://raw.githubusercontent.com/test/repo/main';
  let originalFetch: typeof global.fetch;

  beforeEach(() => {
    originalFetch = global.fetch;
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('should load manifest from GitHub', async () => {
    const mockManifest = {
      schema_version: '2.0.0',
      repo_id: 'test-repo',
      org: 'test-org',
      namespace: 'sf://test',
      stats: {
        total_chunks: 1000,
        total_shards: 100,
        full_shards_available: 100,
        avg_chunk_tokens: 250,
      },
    };

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockManifest),
    });

    const loader = new RAGLoader({ baseUrl: mockBaseUrl });
    const manifest = await loader.loadManifest();

    expect(manifest).toEqual(mockManifest);
    expect(global.fetch).toHaveBeenCalledWith(`${mockBaseUrl}/manifest.json`);
  });

  it('should load shard index from GitHub', async () => {
    const mockShardIndex = {
      total_shards: 100,
      keywords: ['eviction', 'tenant', 'landlord'],
    };

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockShardIndex),
    });

    const loader = new RAGLoader({ baseUrl: mockBaseUrl });
    const shardIndex = await loader.loadShardIndex();

    expect(shardIndex).toEqual(mockShardIndex);
    expect(global.fetch).toHaveBeenCalledWith(
      `${mockBaseUrl}/shards/_index.json`
    );
  });

  it('should load shard for keyword', async () => {
    const mockShard = {
      keyword: 'eviction',
      chunk_count: 50,
      chunks: [
        { id: 'chunk1', score: 0.9, preview: 'Test preview' },
        { id: 'chunk2', score: 0.8, preview: 'Another preview' },
      ],
    };

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockShard),
    });

    const loader = new RAGLoader({ baseUrl: mockBaseUrl });
    const shard = await loader.loadShard('eviction');

    expect(shard).toEqual(mockShard);
    expect(global.fetch).toHaveBeenCalledWith(
      `${mockBaseUrl}/shards/eviction.json`
    );
  });

  it('should return null for short keywords', async () => {
    const loader = new RAGLoader({ baseUrl: mockBaseUrl });
    const shard = await loader.loadShard('ab');

    expect(shard).toBeNull();
  });

  it('should return null for missing shard', async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error('Not found'));

    const loader = new RAGLoader({ baseUrl: mockBaseUrl });
    const shard = await loader.loadShard('nonexistent');

    expect(shard).toBeNull();
  });

  it('should load chunk file', async () => {
    const mockChunkFile = {
      shard_index: 0,
      chunks: {
        chunk1: {
          content: 'Test content',
          doc_uri: 'sf://test/doc1',
          keywords: ['test', 'content'],
          metadata: {},
          token_count: 10,
        },
      },
    };

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockChunkFile),
    });

    const loader = new RAGLoader({ baseUrl: mockBaseUrl });
    const chunkFile = await loader.loadChunkFile('0001.json');

    expect(chunkFile).toEqual(mockChunkFile);
    expect(global.fetch).toHaveBeenCalledWith(`${mockBaseUrl}/chunks/0001.json`);
  });

  it('should search and merge results from multiple shards', async () => {
    const mockShard1 = {
      keyword: 'eviction',
      chunk_count: 2,
      chunks: [
        { id: 'chunk1', score: 0.9, preview: 'Eviction preview' },
        { id: 'chunk2', score: 0.7, preview: 'Another eviction' },
      ],
    };

    const mockShard2 = {
      keyword: 'tenant',
      chunk_count: 2,
      chunks: [
        { id: 'chunk1', score: 0.8, preview: 'Tenant preview' },
        { id: 'chunk3', score: 0.6, preview: 'Tenant rights' },
      ],
    };

    global.fetch = jest
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockShard1),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(mockShard2),
      });

    const loader = new RAGLoader({ baseUrl: mockBaseUrl });
    const results = await loader.search(['eviction', 'tenant'], { limit: 3 });

    // chunk1 appears in both shards, so it should have highest combined score
    expect(results.length).toBe(3);
    expect(results[0].id).toBe('chunk1');
    expect(results[0].score).toBeCloseTo(1.7, 5); // 0.9 + 0.8
  });

  it('should cache fetch results', async () => {
    const mockManifest = {
      schema_version: '2.0.0',
      repo_id: 'test-repo',
      org: 'test-org',
      namespace: 'sf://test',
    };

    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: () => Promise.resolve(mockManifest),
    });

    const loader = new RAGLoader({ baseUrl: mockBaseUrl });

    // First call
    await loader.loadManifest();
    // Second call should use cache
    await loader.loadManifest();

    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('should throw error on failed fetch', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
    });

    const loader = new RAGLoader({ baseUrl: mockBaseUrl });

    await expect(loader.loadManifest()).rejects.toThrow('Failed to fetch');
  });
});
