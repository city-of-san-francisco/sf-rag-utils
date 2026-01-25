import { createServer } from 'node:http';
import express from 'express';
import { postgraphile } from 'postgraphile';
import { makePgService } from 'postgraphile/adaptors/pg';
import { grafserv } from 'postgraphile/grafserv/express/v4';
import type { GraphileConfig } from 'graphile-config';
import { ConstructivePreset } from '@sf-ai/graphile-settings';
import { DEFAULT_SCHEMAS as DEFAULT_SCHEMA_LIST } from './schemas.js';

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 5433;
const PGHOST = process.env.PGHOST || 'localhost';
const PGPORT = process.env.PGPORT || '5432';
const PGUSER = process.env.PGUSER || process.env.USER || 'postgres';
const PGPASSWORD = process.env.PGPASSWORD || '';
const PGDATABASE = process.env.PGDATABASE || 'postgres';

const DATABASE_URL =
  process.env.DATABASE_URL ||
  `postgres://${PGUSER}${PGPASSWORD ? ':' + PGPASSWORD : ''}@${PGHOST}:${PGPORT}/${PGDATABASE}`;

const SCHEMAS = process.env.SCHEMAS
  ? process.env.SCHEMAS.split(',')
  : [...DEFAULT_SCHEMA_LIST];

/**
 * PostGraphile v5 preset using ConstructivePreset from @sf-ai/graphile-settings.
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
 * See @sf-ai/graphile-settings for full documentation.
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
    port: PORT,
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
  const app = express();
  const server = createServer(app);

  server.once('listening', () => {
    server.on('error', (e) => console.error(e));
  });

  await serv.addTo(app, server);

  server.listen(PORT, () => {
    console.log(`PostGraphile v5 server listening at http://localhost:${PORT}`);
    console.log(`GraphQL endpoint: http://localhost:${PORT}/graphql`);
    console.log(`GraphiQL: http://localhost:${PORT}/graphiql`);
    console.log(`Database: ${PGDATABASE}`);
    console.log(`Schemas: ${SCHEMAS.join(', ')}`);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
