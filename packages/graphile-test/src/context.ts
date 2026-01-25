import type { DocumentNode } from 'graphql';
import { print } from 'graphql';
import type { Pool, PoolClient } from 'pg';
import { grafast } from 'grafast';
import type { GraphQLSchema } from 'graphql';
import type { GetConnectionsInput } from './types.js';

interface PgSettings {
  [key: string]: string;
}

export interface RunGraphQLOptions {
  input: GetConnectionsInput;
  schema: GraphQLSchema;
  resolvedPreset: GraphileConfig.ResolvedPreset;
  pgPool: Pool;
  pgClient: PoolClient;
  authRole: string;
  query: string | DocumentNode;
  variables?: Record<string, unknown>;
  reqOptions?: Record<string, unknown>;
}

export const runGraphQLInContext = async <T = unknown>(
  options: RunGraphQLOptions
): Promise<T> => {
  const {
    input,
    schema,
    resolvedPreset,
    pgClient,
    authRole,
    query,
    variables,
  } = options;

  const pgSettings: PgSettings = input.pgSettings || {};

  await setContextOnClient(pgClient, pgSettings, authRole);

  const printed = typeof query === 'string' ? query : print(query);

  const result = await grafast({
    schema,
    source: printed,
    variableValues: variables ?? undefined,
    resolvedPreset,
    contextValue: {
      pgClient,
      pgSettings,
    },
  });

  return result as T;
};

export async function setContextOnClient(
  pgClient: PoolClient,
  pgSettings: Record<string, string>,
  role: string
): Promise<void> {
  await pgClient.query(`SELECT set_config('role', $1, true)`, [role]);

  for (const [key, value] of Object.entries(pgSettings)) {
    await pgClient.query(`SELECT set_config($1, $2, true)`, [
      key,
      String(value),
    ]);
  }
}
