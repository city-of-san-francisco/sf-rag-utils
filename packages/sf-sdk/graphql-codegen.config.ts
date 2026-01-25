import { defineConfig } from '@constructive-io/graphql-codegen';

export default defineConfig({
  targets: {
    default: {
      db: {
        pgpm: {
          modulePath: '../rag-core',
        },
        schemas: ['rag'],
      },
      output: './src/generated',
      tables: {
        include: ['*'],
        exclude: ['_*'],
      },
      queries: {
        include: ['*'],
        exclude: ['_meta', 'query'],
      },
      mutations: {
        include: ['*'],
        exclude: [],
      },
      codegen: {
        maxFieldDepth: 2,
        skipQueryField: true,
      },
      orm: {
        output: './src/generated/orm',
        useSharedTypes: true,
      },
    },
  },
});
