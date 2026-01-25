/**
 * Schema configurations for different environments.
 *
 * These define which PostgreSQL schemas to expose via the GraphQL API.
 * Use the SCHEMAS environment variable to override, or import these
 * constants directly for programmatic configuration.
 */

/**
 * Infrastructure schemas for the constructive platform.
 * These provide core functionality used across all applications.
 */
export const INFRASTRUCTURE_API_SCHEMAS = [
  'metaschema_public',
  'metaschema_modules_public',
  'services_public',
  'actions_public',
  'ddl_audit_public',
  'object_store_public',
  'object_tree_public',
] as const;

/**
 * App-specific schemas for the constructive application.
 * These are in addition to the infrastructure schemas.
 *
 * NOTE: constructive_roles_public was renamed to constructive_auth_public
 * as part of the Phase 2 schema reorganization.
 */
export const APP_SCHEMAS = [
  'constructive_public',
  'constructive_users_public',
  'constructive_user_identifiers_public',
  'constructive_auth_public',
  'constructive_logging_public',
] as const;

/**
 * All constructive schemas combined (infrastructure + app).
 * Use this for full access to the constructive database.
 */
export const ALL_CONSTRUCTIVE_SCHEMAS = [
  ...INFRASTRUCTURE_API_SCHEMAS,
  ...APP_SCHEMAS,
] as const;

/**
 * Default schemas for development/testing.
 * These are the minimal schemas needed for basic functionality.
 */
export const DEFAULT_SCHEMAS = ['metaschema_public', 'services_public'] as const;

/**
 * Test schemas for CI/unit tests.
 */
export const TEST_SCHEMAS = ['test_public'] as const;

export type InfrastructureSchema = (typeof INFRASTRUCTURE_API_SCHEMAS)[number];
export type AppSchema = (typeof APP_SCHEMAS)[number];
export type ConstructiveSchema = (typeof ALL_CONSTRUCTIVE_SCHEMAS)[number];
export type DefaultSchema = (typeof DEFAULT_SCHEMAS)[number];
export type TestSchema = (typeof TEST_SCHEMAS)[number];
