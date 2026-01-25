/**
 * PostGraphile v5 Plugins
 *
 * This module exports all custom plugins for PostGraphile v5.
 * Each plugin can be used individually or combined via the presets.
 */

// Minimal preset - PostGraphile without Node/Relay features
export { MinimalPreset } from './minimal-preset.js';

// Custom inflector using inflekt library
export {
  InflektPlugin,
  InflektPreset,
  CustomInflectorPlugin,
  CustomInflectorPreset,
} from './custom-inflector.js';

// Conflict detector for multi-schema setups
export {
  ConflictDetectorPlugin,
  ConflictDetectorPreset,
} from './conflict-detector.js';

// Inflector logger for debugging
export {
  InflectorLoggerPlugin,
  InflectorLoggerPreset,
} from './inflector-logger.js';

// Enable filtering on all columns (not just indexed)
export {
  EnableAllFilterColumnsPlugin,
  EnableAllFilterColumnsPreset,
} from './enable-all-filter-columns.js';

// Many-to-many with opt-in behavior
export {
  ManyToManyOptInPlugin,
  ManyToManyOptInPreset,
} from './many-to-many-preset.js';

// Primary key only lookups (disable non-PK unique constraints)
export {
  createUniqueLookupPlugin,
  PrimaryKeyOnlyPlugin,
  NoUniqueLookupPlugin,
  PrimaryKeyOnlyPreset,
  NoUniqueLookupPreset,
} from './primary-key-only.js';
export type { UniqueLookupOptions } from './primary-key-only.js';

// Meta schema plugin for introspection (tables, fields, indexes, constraints)
export {
  MetaSchemaPlugin,
  MetaSchemaPreset,
} from './meta-schema.js';
