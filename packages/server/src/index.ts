import { createServer } from 'node:http';
import express from 'express';
import { postgraphile } from 'postgraphile';
import { makePgService } from 'postgraphile/adaptors/pg';
import { grafserv } from 'postgraphile/grafserv/express/v4';
import type { GraphileConfig } from 'graphile-config';
import { ConstructivePreset } from '@constructive-io/settings';
import { getPgEnvOptions } from 'pg-env';
import { teardownPgPools } from 'pg-cache';
import { DEFAULT_SCHEMAS as DEFAULT_SCHEMA_LIST } from './schemas.js';
import {
  validateDatabase,
  printValidationError,
} from './validate-database.js';

const SERVER_PORT = process.env.SERVER_PORT ? parseInt(process.env.SERVER_PORT, 10) : 5433;

// Use pg-env to get PostgreSQL configuration from environment variables
const pgConfig = getPgEnvOptions();
const { host, port, user, password, database } = pgConfig;

const DATABASE_URL =
  process.env.DATABASE_URL ||
  `postgres://${user}${password ? ':' + password : ''}@${host}:${port}/${database}`;

const SCHEMAS = process.env.SCHEMAS
  ? process.env.SCHEMAS.split(',')
  : [...DEFAULT_SCHEMA_LIST];

/**
 * PostGraphile v5 preset using ConstructivePreset from @constructive-io/settings.
 *
 * The ConstructivePreset includes:
 * - MinimalPreset (no Node/Relay features, keeps `id` as `id`)
 * - ConflictDetectorPreset (warns about naming conflicts)
 * - InflektPreset (custom inflection rules)
 * - InflectorLoggerPreset (debugging, enable with INFLECTOR_LOG=1)
 * - NoUniqueLookupPreset (disables *ByEmail, *ByUsername, etc.)
 * - PostGraphileConnectionFilterPreset (powerful `filter` argument)
 * - EnableAllFilterColumnsPreset (filter on all columns, not just indexed)
 * - ManyToManyOptInPreset (opt-in many-to-many via @behavior +manyToMany)
 *
 * See @constructive-io/settings for full documentation.
 */
const preset: GraphileConfig.Preset = {
  extends: [ConstructivePreset],
  pgServices: [
    makePgService({
      connectionString: DATABASE_URL,
      schemas: SCHEMAS,
    }),
  ],
  grafserv: {
    port: SERVER_PORT,
    graphqlPath: '/graphql',
    graphiqlPath: '/graphiql',
    websockets: true,
  },
  grafast: {
    explain: process.env.NODE_ENV === 'development',
  },
};

const pgl = postgraphile(preset);
const serv = pgl.createServ(grafserv);

async function main() {
  // Validate database has required RAG schema and tables
  console.log('Validating database...');
  const validation = await validateDatabase(DATABASE_URL);

  if (!validation.valid) {
    printValidationError(validation);
    process.exit(1);
  }

  console.log('Database validation passed.');
  console.log('');

  const app = express();
  const server = createServer(app);

  server.once('listening', () => {
    server.on('error', (e) => console.error(e));
  });

  await serv.addTo(app, server);

  server.listen(SERVER_PORT, () => {
    console.log(`PostGraphile v5 server listening at http://localhost:${SERVER_PORT}`);
    console.log(`GraphQL endpoint: http://localhost:${SERVER_PORT}/graphql`);
    console.log(`GraphiQL: http://localhost:${SERVER_PORT}/graphiql`);
    console.log(`Database: ${database}`);
    console.log(`Schemas: ${SCHEMAS.join(', ')}`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('Shutting down...');
    await pgl.release();
    await teardownPgPools(true);
    server.close(() => {
      console.log('Server closed');
      process.exit(0);
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
