import { describe, it, expect, beforeAll } from 'vitest';
import { makeSchema } from 'graphile-build';
import { makePgService } from 'postgraphile/adaptors/pg';
import type { GraphileConfig } from 'graphile-config';
import {
  MinimalPreset,
  InflektPreset,
  PrimaryKeyOnlyPreset,
  NoUniqueLookupPreset,
} from '@sf-ai/graphile-settings';
import { GraphQLSchema } from 'graphql';
import { Client } from 'pg';

/**
 * Build database URL from environment variables.
 * Supports both DATABASE_URL and individual PG* variables.
 */
const DATABASE_URL =
  process.env.DATABASE_URL ||
  `postgres://${process.env.PGUSER || process.env.USER || 'postgres'}:${process.env.PGPASSWORD || ''}@${process.env.PGHOST || 'localhost'}:${process.env.PGPORT || '5432'}/${process.env.PGDATABASE || 'test_db'}`;

/**
 * Schema to use for tests.
 * In CI, we use test_public which is created by fixtures/test-schema.sql.
 * For local testing against constructive, you can override with SCHEMAS env var.
 */
const SCHEMAS = process.env.SCHEMAS
  ? process.env.SCHEMAS.split(',')
  : ['test_public'];

/**
 * Check if database is available before running tests.
 * Tests will be skipped if no database connection is available.
 */
async function isDatabaseAvailable(): Promise<boolean> {
  const client = new Client({ connectionString: DATABASE_URL });
  try {
    await client.connect();
    await client.end();
    return true;
  } catch {
    return false;
  }
}

let dbAvailable = false;
beforeAll(async () => {
  dbAvailable = await isDatabaseAvailable();
  if (!dbAvailable) {
    console.log('Database not available, tests will be skipped');
    console.log('To run tests locally, start PostgreSQL and run:');
    console.log('  psql -f fixtures/test-schema.sql');
    console.log('  npm test');
  }
});

function getMutationFieldNames(schema: GraphQLSchema): string[] {
  const mutationType = schema.getMutationType();
  if (!mutationType) return [];
  return Object.keys(mutationType.getFields());
}

function getQueryFieldNames(schema: GraphQLSchema): string[] {
  const queryType = schema.getQueryType();
  if (!queryType) return [];
  return Object.keys(queryType.getFields());
}

describe('PrimaryKeyOnlyPlugin', () => {
  describe('NoUniqueLookupPreset (disableAllUniqueLookups: true)', () => {
    let schema: GraphQLSchema;

    beforeAll(async () => {
      if (!dbAvailable) return;
      const preset: GraphileConfig.Preset = {
        extends: [MinimalPreset, InflektPreset, NoUniqueLookupPreset],
        pgServices: [
          makePgService({
            connectionString: DATABASE_URL,
            schemas: SCHEMAS,
          }),
        ],
      };

      const { schema: builtSchema } = await makeSchema(preset);
      schema = builtSchema;
    });

    it('should have primary key mutations (updateX, deleteX)', () => {
      if (!dbAvailable) return;
      const mutations = getMutationFieldNames(schema);

      // Should have basic mutations like updateUser, deleteUser
      // (not updateUserByEmail, deleteUserByEmail)
      const hasUpdateUser = mutations.includes('updateUser');
      const hasDeleteUser = mutations.includes('deleteUser');
      const hasUpdatePost = mutations.includes('updatePost');
      const hasDeletePost = mutations.includes('deletePost');

      expect(hasUpdateUser).toBe(true);
      expect(hasDeleteUser).toBe(true);
      expect(hasUpdatePost).toBe(true);
      expect(hasDeletePost).toBe(true);
    });

    it('should NOT have non-primary-key mutations (updateXByY, deleteXByY)', () => {
      if (!dbAvailable) return;
      const mutations = getMutationFieldNames(schema);

      // Should NOT have mutations like updateUserByEmail, deleteUserByUsername
      const hasUpdateByMutations = mutations.some(
        (m) => m.startsWith('update') && m.includes('By')
      );
      const hasDeleteByMutations = mutations.some(
        (m) => m.startsWith('delete') && m.includes('By')
      );

      expect(hasUpdateByMutations).toBe(false);
      expect(hasDeleteByMutations).toBe(false);
    });

    it('should NOT have single-record query lookups (no userByEmail style queries)', () => {
      if (!dbAvailable) return;
      const queries = getQueryFieldNames(schema);

      // Should NOT have queries like userByEmail, userByUsername, postBySlug
      const hasByQueries = queries.some(
        (q) => q.includes('By') && !q.startsWith('all')
      );

      expect(hasByQueries).toBe(false);
    });

    it('should NOT have primary key query lookups when disableAllUniqueLookups is true', () => {
      if (!dbAvailable) return;
      const queries = getQueryFieldNames(schema);

      // With disableAllUniqueLookups: true, even primary key lookups are disabled
      // So we should NOT have user(id), post(id) queries
      const hasUserQuery = queries.includes('user');
      const hasPostQuery = queries.includes('post');

      expect(hasUserQuery).toBe(false);
      expect(hasPostQuery).toBe(false);
    });

    it('should have collection queries (users, posts, etc.)', () => {
      if (!dbAvailable) return;
      const queries = getQueryFieldNames(schema);

      // Should have plural collection queries
      const hasUsersQuery = queries.includes('users');
      const hasPostsQuery = queries.includes('posts');
      const hasTagsQuery = queries.includes('tags');

      expect(hasUsersQuery).toBe(true);
      expect(hasPostsQuery).toBe(true);
      expect(hasTagsQuery).toBe(true);
    });
  });

  describe('PrimaryKeyOnlyPreset (disableAllUniqueLookups: false)', () => {
    let schema: GraphQLSchema;

    beforeAll(async () => {
      if (!dbAvailable) return;
      const preset: GraphileConfig.Preset = {
        extends: [MinimalPreset, InflektPreset, PrimaryKeyOnlyPreset],
        pgServices: [
          makePgService({
            connectionString: DATABASE_URL,
            schemas: SCHEMAS,
          }),
        ],
      };

      const { schema: builtSchema } = await makeSchema(preset);
      schema = builtSchema;
    });

    it('should have primary key mutations (updateX, deleteX)', () => {
      if (!dbAvailable) return;
      const mutations = getMutationFieldNames(schema);

      const hasUpdateUser = mutations.includes('updateUser');
      const hasDeleteUser = mutations.includes('deleteUser');
      const hasUpdatePost = mutations.includes('updatePost');
      const hasDeletePost = mutations.includes('deletePost');

      expect(hasUpdateUser).toBe(true);
      expect(hasDeleteUser).toBe(true);
      expect(hasUpdatePost).toBe(true);
      expect(hasDeletePost).toBe(true);
    });

    it('should NOT have non-primary-key mutations (updateXByY, deleteXByY)', () => {
      if (!dbAvailable) return;
      const mutations = getMutationFieldNames(schema);

      const hasUpdateByMutations = mutations.some(
        (m) => m.startsWith('update') && m.includes('By')
      );
      const hasDeleteByMutations = mutations.some(
        (m) => m.startsWith('delete') && m.includes('By')
      );

      expect(hasUpdateByMutations).toBe(false);
      expect(hasDeleteByMutations).toBe(false);
    });

    it('should have primary key query lookups (user(id), post(id))', () => {
      if (!dbAvailable) return;
      const queries = getQueryFieldNames(schema);

      // Should have single-record queries by primary key
      const hasUserQuery = queries.includes('user');
      const hasPostQuery = queries.includes('post');
      const hasTagQuery = queries.includes('tag');

      expect(hasUserQuery).toBe(true);
      expect(hasPostQuery).toBe(true);
      expect(hasTagQuery).toBe(true);
    });

    it('should NOT have non-primary-key query lookups (userByEmail, postBySlug)', () => {
      if (!dbAvailable) return;
      const queries = getQueryFieldNames(schema);

      // Should NOT have queries like userByEmail, userByUsername, postBySlug
      const hasByQueries = queries.some(
        (q) => q.includes('By') && !q.startsWith('all')
      );

      expect(hasByQueries).toBe(false);
    });
  });
});

describe('Mutation field naming', () => {
  let schema: GraphQLSchema;

  beforeAll(async () => {
    if (!dbAvailable) return;
    const preset: GraphileConfig.Preset = {
      extends: [MinimalPreset, InflektPreset, NoUniqueLookupPreset],
      pgServices: [
        makePgService({
          connectionString: DATABASE_URL,
          schemas: SCHEMAS,
        }),
      ],
    };

    const { schema: builtSchema } = await makeSchema(preset);
    schema = builtSchema;
  });

  it('should list all mutation fields for debugging', () => {
    if (!dbAvailable) return;
    const mutations = getMutationFieldNames(schema);
    console.log('All mutations:', mutations.sort());

    // This test always passes - it's for debugging
    expect(mutations.length).toBeGreaterThan(0);
  });

  it('should list all query fields for debugging', () => {
    if (!dbAvailable) return;
    const queries = getQueryFieldNames(schema);
    console.log('All queries:', queries.sort());

    // This test always passes - it's for debugging
    expect(queries.length).toBeGreaterThan(0);
  });
});
