<p align="center" width="100%">
  <img height="250" src="https://github.com/city-of-san-francisco/.github/blob/main/assets/logo.svg" />
</p>

<p align="center" width="100%">
   <a href="https://github.com/city-of-san-francisco/license"><img height="20" src="https://img.shields.io/badge/license-SF-blue.svg"/></a>
   <a href="https://github.com/city-of-san-francisco/sf-rag-utils/actions/workflows/ci.yml"><img height="20" src="https://github.com/city-of-san-francisco/sf-rag-utils/actions/workflows/ci.yml/badge.svg" /></a>
   <a href="https://www.npmjs.com/package/@san-francisco/sf-docs-embeddings"><img height="20" src="https://img.shields.io/github/package-json/v/city-of-san-francisco/sf-rag-utils?filename=packages%2Fsf-docs-embeddings%2Fpackage.json"/></a>
</p>

<p align="center" width="100%">
  <a href="https://github.com/city-of-san-francisco/sf-rag-utils">A pgpm workspace for building agentic, database-driven AI applications for the City of San Francisco.</a>
</p>

# @san-francisco/sf-docs-embeddings

San Francisco documentation embeddings - example RAG data package.

## Overview

This package demonstrates how to ship pre-computed embeddings as PGPM migrations. It creates a sample collection with San Francisco city documentation and example embeddings.

## What This Package Does

1. Creates an embedding model configuration for `text-embedding-3-small`
2. Creates the `sf-docs` collection with semantic chunking config
3. Seeds example documents and chunks
4. (In production) Would include actual vector embeddings

## Usage

```bash
# Install the RAG schema first
pgpm deploy @sf-ai/rag-core

# Then install this data package
pgpm deploy @san-francisco/sf-docs-embeddings
```

## Data Structure

After installation, you'll have:

- **Collection**: `sf-docs` - San Francisco city documentation
- **Model**: `text-embedding-3-small` (OpenAI, 1536 dimensions)
- **Documents**: Example SF city services content
- **Chunks**: Semantically chunked document segments

## Creating Your Own Data Package

To create a similar data package for your own embeddings:

1. Generate embeddings using your preferred model
2. Export using `rag.export_collection_json()`
3. Convert the JSON to SQL INSERT statements
4. Package as a PGPM module

Example workflow:
```sql
-- Export your collection
SELECT rag.export_collection_json('your-collection-id');

-- Or export as CSV for processing
SELECT * FROM rag.export_embeddings_csv('your-collection-id');
```

## Dependencies

- `@sf-ai/rag-core`

## License

[SF License](https://github.com/city-of-san-francisco/license)
