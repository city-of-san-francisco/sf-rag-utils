/**
 * @constructive-io/settings
 *
 * Shared PostGraphile v5 settings, presets, and plugins for Constructive.
 *
 * This package provides:
 * - Custom plugins for PostGraphile v5
 * - Pre-configured presets combining multiple plugins
 *
 * USAGE:
 *
 * 1. Use the main preset:
 * ```typescript
 * import { ConstructivePreset } from '@constructive-io/settings';
 * ```
 *
 * 2. Use individual plugins:
 * ```typescript
 * import { MinimalPreset, InflektPreset } from '@constructive-io/settings/plugins';
 * ```
 */

// Main preset
export { ConstructivePreset } from './presets/constructive-preset.js';

// Re-export all plugins for convenience
export * from './plugins/index.js';
