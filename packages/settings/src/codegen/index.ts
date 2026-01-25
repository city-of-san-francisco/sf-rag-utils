/**
 * Codegen utilities for SDK generation
 *
 * This module exports patterns and configurations for use with
 * @constructive-io/graphql-codegen to ensure the generated SDK
 * matches our server's exposed operations.
 */

export {
  UNIQUE_CONSTRAINT_QUERY_PATTERNS,
  UNIQUE_CONSTRAINT_MUTATION_PATTERNS,
  CODEGEN_EXCLUSION_CONFIG,
} from './exclusion-patterns.js';
