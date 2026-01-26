# @constructive-io/settings

Shared PostGraphile v5 settings, presets, and plugins for Constructive.

## Installation

```bash
pnpm add @constructive-io/settings
```

## Usage

```typescript
import { ConstructivePreset } from '@constructive-io/settings';
import { makePgService } from 'postgraphile/adaptors/pg';

const preset: GraphileConfig.Preset = {
  extends: [ConstructivePreset],
  pgServices: [
    makePgService({
      connectionString: DATABASE_URL,
      schemas: ['public'],
    }),
  ],
};
```

## Features

- Custom plugins for PostGraphile v5
- Pre-configured presets combining multiple plugins
- Minimal preset (no Node/Relay features)
- Custom inflection using inflekt library
- Connection filter plugin configuration
- Many-to-many relationships (opt-in)
