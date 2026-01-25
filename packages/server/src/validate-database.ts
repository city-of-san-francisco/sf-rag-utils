/**
 * Database validation for SF RAG Utils server
 *
 * Validates that the connected database has the required RAG schema
 * and tables before starting the PostGraphile server.
 */

import pg from 'pg';

const REQUIRED_SCHEMA = 'rag';

const REQUIRED_TABLES = [
  'embedding_model',
  'collection',
  'collection_model',
  'document',
  'chunk',
  'embedding',
];

interface ValidationResult {
  valid: boolean;
  missingSchema: boolean;
  missingTables: string[];
}

/**
 * Validates that the database has the required RAG schema and tables.
 *
 * @param connectionString - PostgreSQL connection string
 * @returns Validation result with details about what's missing
 */
export async function validateDatabase(
  connectionString: string
): Promise<ValidationResult> {
  const client = new pg.Client({ connectionString });

  try {
    await client.connect();

    // Check if the rag schema exists
    const schemaResult = await client.query(
      `SELECT schema_name FROM information_schema.schemata WHERE schema_name = $1`,
      [REQUIRED_SCHEMA]
    );

    if (schemaResult.rows.length === 0) {
      return {
        valid: false,
        missingSchema: true,
        missingTables: REQUIRED_TABLES,
      };
    }

    // Check which tables exist
    const tablesResult = await client.query(
      `SELECT table_name FROM information_schema.tables 
       WHERE table_schema = $1 AND table_name = ANY($2)`,
      [REQUIRED_SCHEMA, REQUIRED_TABLES]
    );

    const existingTables = tablesResult.rows.map((row) => row.table_name);
    const missingTables = REQUIRED_TABLES.filter(
      (table) => !existingTables.includes(table)
    );

    return {
      valid: missingTables.length === 0,
      missingSchema: false,
      missingTables,
    };
  } finally {
    await client.end();
  }
}

/**
 * Prints a helpful error message when database validation fails.
 */
export function printValidationError(result: ValidationResult): void {
  console.error('\n');
  console.error('='.repeat(60));
  console.error('DATABASE VALIDATION FAILED');
  console.error('='.repeat(60));
  console.error('\n');

  if (result.missingSchema) {
    console.error(`The required schema '${REQUIRED_SCHEMA}' does not exist.`);
    console.error('\n');
  } else if (result.missingTables.length > 0) {
    console.error(`Missing tables in '${REQUIRED_SCHEMA}' schema:`);
    result.missingTables.forEach((table) => {
      console.error(`  - ${table}`);
    });
    console.error('\n');
  }

  console.error('To provision your database, run the bootstrap script:');
  console.error('\n');
  console.error('  cd packages/server');
  console.error('  pnpm bootstrap');
  console.error('\n');
  console.error('This will:');
  console.error('  1. Start a local PostgreSQL container (via pgpm docker)');
  console.error('  2. Create the database');
  console.error('  3. Deploy the RAG schema and tables (via pgpm deploy)');
  console.error('\n');
  console.error('Prerequisites:');
  console.error('  - Docker installed and running');
  console.error('  - pgpm CLI installed (npm install -g pgpm)');
  console.error('\n');
  console.error('For more information, see the README or run:');
  console.error('  pnpm bootstrap --help');
  console.error('\n');
  console.error('='.repeat(60));
  console.error('\n');
}
