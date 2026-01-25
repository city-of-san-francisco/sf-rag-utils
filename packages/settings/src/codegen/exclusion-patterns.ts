/**
 * Codegen Exclusion Patterns
 *
 * These patterns are used by the SDK codegen to exclude queries and mutations
 * that our server doesn't expose due to our custom presets.
 *
 * WHY THIS EXISTS:
 * The `@constructive-io/graphql-codegen` package uses its own PostGraphile
 * configuration, which differs from our server's preset. Our server uses
 * `NoUniqueLookupPreset` to disable queries/mutations for non-primary-key
 * unique constraints.
 *
 * To match that behavior in the codegen, we use the `queries.exclude` and
 * `mutations.exclude` filters with these glob patterns.
 *
 * PATTERNS EXPLAINED:
 * - *ByUsername, *ByEmail, *BySlug, *ByName - Single unique constraint lookups
 * - *ByNameAndParentId - Composite unique constraint lookups
 * - update and delete variants - Mutations for the above
 *
 * USAGE:
 * ```typescript
 * import { UNIQUE_CONSTRAINT_QUERY_PATTERNS, UNIQUE_CONSTRAINT_MUTATION_PATTERNS } from '@graphile-v5-spike/settings/codegen';
 *
 * await generate({
 *   queries: { exclude: UNIQUE_CONSTRAINT_QUERY_PATTERNS },
 *   mutations: { exclude: UNIQUE_CONSTRAINT_MUTATION_PATTERNS },
 * });
 * ```
 */

/**
 * Query patterns to exclude from codegen.
 * These match queries like `userByUsername`, `userByEmail`, `postBySlug`, etc.
 */
export const UNIQUE_CONSTRAINT_QUERY_PATTERNS = [
  '*ByUsername',
  '*ByEmail',
  '*BySlug',
  '*ByName',
  '*ByNameAndParentId',
] as const;

/**
 * Mutation patterns to exclude from codegen.
 * These match mutations like `updateUserByUsername`, `deleteUserByEmail`, etc.
 */
export const UNIQUE_CONSTRAINT_MUTATION_PATTERNS = [
  'update*ByUsername',
  'update*ByEmail',
  'update*BySlug',
  'update*ByName',
  'update*ByNameAndParentId',
  'delete*ByUsername',
  'delete*ByEmail',
  'delete*BySlug',
  'delete*ByName',
  'delete*ByNameAndParentId',
] as const;

/**
 * Combined exclusion config for use with @constructive-io/graphql-codegen.
 *
 * USAGE:
 * ```typescript
 * import { CODEGEN_EXCLUSION_CONFIG } from '@graphile-v5-spike/settings/codegen';
 *
 * await generate({
 *   ...CODEGEN_EXCLUSION_CONFIG,
 *   // other options
 * });
 * ```
 */
export const CODEGEN_EXCLUSION_CONFIG = {
  queries: {
    exclude: [...UNIQUE_CONSTRAINT_QUERY_PATTERNS] as string[],
  },
  mutations: {
    exclude: [...UNIQUE_CONSTRAINT_MUTATION_PATTERNS] as string[],
  },
};
