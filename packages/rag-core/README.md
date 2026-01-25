<p align="center" width="100%">
  <img height="250" src="https://github.com/city-of-san-francisco/.github/blob/main/assets/logo.svg" />
</p>

<p align="center" width="100%">
   <a href="https://github.com/city-of-san-francisco/license"><img height="20" src="https://img.shields.io/badge/license-SF-blue.svg"/></a>
   <a href="https://github.com/city-of-san-francisco/sf-rag-utils/actions/workflows/ci.yml"><img height="20" src="https://github.com/city-of-san-francisco/sf-rag-utils/actions/workflows/ci.yml/badge.svg" /></a>
   <a href="https://www.npmjs.com/package/@sf-ai/rag-core"><img height="20" src="https://img.shields.io/github/package-json/v/city-of-san-francisco/sf-rag-utils?filename=packages%2Frag-core%2Fpackage.json"/></a>
</p>

<p align="center" width="100%">
  <a href="https://github.com/city-of-san-francisco/sf-rag-utils">A pgpm workspace for building agentic, database-driven AI applications for the City of San Francisco.</a>
</p>

# @sf-ai/rag-core

Core RAG (Retrieval-Augmented Generation) schema with pgvector support for document embeddings.

## Overview

This package provides the foundational database schema for storing and managing document embeddings using PostgreSQL and pgvector. It supports:

- Multiple embedding models per collection
- Semantic chunking strategies
- JSON/CSV import and export for migrations

## Schema

### Tables

| Table | Description |
|-------|-------------|
| `rag.embedding_model` | Embedding model configurations (OpenAI, Cohere, local, etc.) |
| `rag.collection` | Document collections with chunking configuration |
| `rag.collection_model` | Links collections to embedding models (many-to-many) |
| `rag.document` | Source documents with content and metadata |
| `rag.chunk` | Document segments/chunks for embedding |
| `rag.embedding` | Vector embeddings (pgvector) linked to chunks |

### Chunking Configuration

The `chunk_config` JSONB column on `rag.collection` supports:

```json
{
  "strategy": "semantic",
  "max_tokens": 512,
  "overlap_tokens": 50
}
```

Supported strategies: `semantic`, `fixed`, `sentence`, `paragraph`

## Installation

```bash
pgpm deploy @sf-ai/rag-core
```

## Requirements

- PostgreSQL 17+
- pgvector extension

## License

[SF License](https://github.com/city-of-san-francisco/license)
