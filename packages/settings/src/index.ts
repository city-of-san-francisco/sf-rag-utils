/**
 * @sf-ai/graphile-settings
 *
 * Shared PostGraphile v5 settings, presets, and plugins for Constructive.
 *
 * This package provides:
 * - Custom plugins for PostGraphile v5
 * - Pre-configured presets combining multiple plugins
 * - Codegen exclusion patterns for SDK generation
 *
 * USAGE:
 *
 * 1. Use the main preset:
 * ```typescript
 * import { ConstructivePreset } from '@sf-ai/graphile-settings';
 * ```
 *
 * 2. Use individual plugins:
 * ```typescript
 * import { MinimalPreset, InflektPreset } from '@sf-ai/graphile-settings/plugins';
 * ```
 *
 * 3. Use codegen exclusion patterns:
 * ```typescript
 * import { CODEGEN_EXCLUSION_CONFIG } from '@sf-ai/graphile-settings/codegen';
 * ```
 */

// Main preset
export { ConstructivePreset } from './presets/constructive-preset.js';

// Re-export all plugins for convenience
export * from './plugins/index.js';

// Re-export codegen utilities
export * from './codegen/index.js';
