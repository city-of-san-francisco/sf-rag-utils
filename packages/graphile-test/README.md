# @sf-rag/graphile-test

PostGraphile v5 Testing Utilities - GraphQL integration testing with isolated databases.

## Features

- Per-test rollback via savepoints for isolation
- RLS-aware context injection (setContext)
- GraphQL integration testing with query() and snapshot support
- Support for custom PostGraphile v5 presets
- Seed adapters for SQL files, custom functions, and composition

## Usage

```typescript
import { getConnections, seed } from '@sf-rag/graphile-test';
import { ConstructivePreset } from '@constructive-io/settings';

let db, query, teardown;

beforeAll(async () => {
  ({ db, query, teardown } = await getConnections({
    schemas: ['app_public'],
    authRole: 'authenticated',
    preset: ConstructivePreset,
  }, [
    seed.sqlfile(['./setup.sql'])
  ]));
});

beforeEach(() => db.beforeEach());
afterEach(() => db.afterEach());
afterAll(() => teardown());

it('runs a GraphQL mutation', async () => {
  const res = await query(`mutation { ... }`, { input: { ... } });
  expect(res.data.createUser.username).toBe('alice');
});
```

## License

MIT
