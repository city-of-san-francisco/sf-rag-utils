<p align="center" width="100%">
  <img height="250" src="https://github.com/city-of-san-francisco/.github/blob/main/assets/logo.svg" />
</p>

<p align="center" width="100%">
   <a href="https://github.com/city-of-san-francisco/license"><img height="20" src="https://img.shields.io/badge/license-SF-blue.svg"/></a>
   <a href="https://github.com/city-of-san-francisco/sf-bot/actions/workflows/ci.yml"><img height="20" src="https://github.com/city-of-san-francisco/sf-bot/actions/workflows/ci.yml/badge.svg" /></a>
</p>

# sf-bot

A pgpm workspace for building database-driven applications for the City of San Francisco.

## Prerequisites

- Node.js 20+
- pnpm
- Docker
- pgpm (`npm install -g pgpm`)

## Quick Start

```sh
# Install dependencies
pnpm install

# Start PostgreSQL
pgpm docker start

# Load environment variables
eval "$(pgpm env)"

# Deploy a module to a database
cd packages/sf-bot
pgpm deploy --createdb --database sf_bot_dev

# Run tests
pnpm test
```

## Development Workflow

### Creating a New Module

```sh
pgpm init
```

### Adding a Database Change

```sh
cd packages/your-module
pgpm add schemas/app/tables/my_table --requires schemas/app
```

This creates three files:
- `deploy/schemas/app/tables/my_table.sql` — Creates the object
- `revert/schemas/app/tables/my_table.sql` — Removes the object
- `verify/schemas/app/tables/my_table.sql` — Confirms deployment

### Deploying Changes

```sh
pgpm deploy --database your_db --createdb
```

### Running Tests

```sh
# Run all tests
pnpm test

# Run tests in watch mode
pnpm test:watch

# Run tests with database environment
pgpm env pnpm test
```

## Writing Tests

Tests use `pgsql-test` for isolated database testing with transaction rollback:

```typescript
import { getConnections } from 'pgsql-test';

let db: any;
let teardown: () => Promise<void>;

beforeAll(async () => {
  ({ db, teardown } = await getConnections());
});

afterAll(() => teardown());
beforeEach(() => db.beforeEach());
afterEach(() => db.afterEach());

test('database query works', async () => {
  const result = await db.query('SELECT 1 as num');
  expect(result.rows[0].num).toBe(1);
});
```

### Testing with PGPM Module Seeding

```typescript
import { getConnections, seed } from 'pgsql-test';

const { db, teardown } = await getConnections({}, [
  seed.pgpm(process.cwd())  // Deploy module from current directory
]);
```

### Testing RLS Policies

```typescript
db.setContext({
  role: 'authenticated',
  'request.jwt.claim.sub': userId
});

const result = await db.query('SELECT * FROM user_data');
// Only returns rows visible to this user
```

## Project Structure

```
sf-bot/
├── README.md
├── package.json
├── pgpm.json
├── pnpm-workspace.yaml
├── packages/
│   ├── rag-core/             # Core RAG schema with pgvector
│   ├── rag-functions/        # RAG import/export/search functions
│   ├── rag-indexes/          # Vector index helpers (HNSW, IVFFlat)
│   ├── sf-bot/               # Main application module
│   └── sf-docs-embeddings/   # Example SF docs data package
└── skills/                   # AI agent skills documentation
    ├── pgpm-*/               # pgpm CLI and workflow skills
    └── pgsql-test-*/         # Database testing skills
```

## Skills Reference

The `skills/` directory contains documentation for AI agents working with this codebase:

**pgpm Skills:**
- `pgpm-cli` — Complete CLI command reference
- `pgpm-docker` — Docker container management
- `pgpm-env` — Environment variable configuration
- `pgpm-changes` — Authoring database changes
- `pgpm-init` — Initializing workspaces and modules
- `pgpm-workspace` — Workspace structure and management
- `pgpm-testing` — Running integration tests

**pgsql-test Skills:**
- `pgsql-test-rls` — Testing Row-Level Security policies
- `pgsql-test-seeding` — Seeding test databases
- `pgsql-test-exceptions` — Handling expected failures
- `pgsql-test-helpers` — Reusable test utilities
- `pgsql-test-scenario-setup` — Complex test scenarios
- `pgsql-test-snapshot` — Snapshot testing utilities

## Credits

Built by the [Constructive](https://constructive.io) team — creators of modular Postgres tooling for secure, composable backends.

## Disclaimer

AS DESCRIBED IN THE LICENSES, THE SOFTWARE IS PROVIDED "AS IS", AT YOUR OWN RISK, AND WITHOUT WARRANTIES OF ANY KIND.

No developer or entity involved in creating this software will be liable for any claims or damages whatsoever associated with your use, inability to use, or your interaction with other users of the code, including any direct, indirect, incidental, special, exemplary, punitive or consequential damages, or loss of profits, cryptocurrencies, tokens, or anything else of value.

## License

[SF License](https://github.com/city-of-san-francisco/license)
