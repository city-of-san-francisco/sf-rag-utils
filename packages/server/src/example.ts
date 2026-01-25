import { Request } from 'express';
import { GraphileServer, TenantConfig } from './server.js';

const DATABASE_URL = process.env.DATABASE_URL || 'postgres://localhost/postgres';

async function resolveTenant(req: Request): Promise<TenantConfig | null> {
  const databaseId = req.headers['x-database-id'] as string | undefined;
  const schemas = req.headers['x-schemas'] as string | undefined;

  if (databaseId) {
    return {
      connectionString: `postgres://localhost/${databaseId}`,
      schemas: schemas?.split(',') ?? ['public'],
      anonRole: 'anon',
    };
  }

  return {
    connectionString: DATABASE_URL,
    schemas: ['public'],
    anonRole: 'anon',
  };
}

const server = new GraphileServer({
  port: parseInt(process.env.PORT || '5433', 10),
  resolveTenant,
});

server.start().catch((e) => {
  console.error(e);
  process.exit(1);
});

process.on('SIGINT', async () => {
  await server.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await server.stop();
  process.exit(0);
});
