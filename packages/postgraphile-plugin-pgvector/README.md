# postgraphile-plugin-pgvector

PostGraphile v5 plugin for pgvector similarity search.

## Features

- Vector similarity search with configurable metrics (COSINE, L2, IP)
- Support for multiple vector collections
- Configurable limit and offset for pagination
- Integration with PostGraphile v5 presets

## Usage

```typescript
import { PgVectorPreset } from 'postgraphile-plugin-pgvector';
import { ConstructivePreset } from '@constructive-io/settings';

const preset = {
  extends: [
    ConstructivePreset,
    PgVectorPreset({
      collections: [{
        schema: 'public',
        table: 'documents',
        embeddingColumn: 'embedding',
        graphqlFieldName: 'vectorSearchDocument',
      }],
      defaultMetric: 'COSINE',
      maxLimit: 100,
    }),
  ],
};
```

## License

MIT
