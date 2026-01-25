export type {
  Message,
  GenerateInput,
  StreamCallbacks,
  AgentState,
  AgentProvider,
  AgentKitConfig,
} from './types';

export { AgentKit, createAgentKit } from './kit';

export { OllamaProvider, createOllamaProvider } from './ollama';
export type { OllamaConfig } from './ollama';

export { RAGProvider, createRAGProvider } from './rag';
export type { RAGConfig } from './rag';

export {
  createAdapter,
  createFetchAdapter,
  createCallbackAdapter,
} from './adapters';
export type {
  CustomAdapterConfig,
  FetchAdapterConfig,
  CallbackAdapterConfig,
} from './adapters';

import { AgentKit } from './kit';
import { OllamaProvider } from './ollama';
import type { OllamaConfig } from './ollama';
import { RAGProvider } from './rag';
import type { RAGConfig } from './rag';

export function createOllamaKit(config?: OllamaConfig): AgentKit {
  const kit = new AgentKit();
  kit.addProvider(new OllamaProvider(config));
  return kit;
}

export interface RAGKitConfig {
  ragEnabled?: boolean;
  databaseUrl?: string;
  ollamaHost?: string;
  embeddingModel?: string;
  chatModel?: string;
  similarityThreshold?: number;
  contextLimit?: number;
  schema?: string;
}

/**
 * Create an AgentKit configured for RAG or direct Ollama based on environment variables.
 * 
 * Environment variables:
 * - RAG_ENABLED: Set to 'true' to enable RAG (default: true if RAG_DATABASE_URL is set)
 * - RAG_DATABASE_URL: PostgreSQL connection string for RAG database
 * - OLLAMA_HOST: Ollama server URL (default: http://localhost:11434)
 * - RAG_EMBEDDING_MODEL: Model for embeddings (default: nomic-embed-text)
 * - RAG_CHAT_MODEL: Model for chat (default: llama3.2)
 * - RAG_SIMILARITY_THRESHOLD: Similarity threshold (default: 0.5)
 * - RAG_CONTEXT_LIMIT: Number of chunks to retrieve (default: 5)
 * - RAG_SCHEMA: PostgreSQL schema (default: intelligence)
 */
export function createRAGKit(config: RAGKitConfig = {}): AgentKit {
  const getEnv = (key: string): string | undefined => {
    if (typeof process !== 'undefined' && process.env) {
      return process.env[key] || process.env[`NEXT_PUBLIC_${key}`];
    }
    return undefined;
  };

  const databaseUrl = config.databaseUrl || getEnv('RAG_DATABASE_URL');
  const ollamaHost = config.ollamaHost || getEnv('OLLAMA_HOST') || 'http://localhost:11434';
  const ragEnabledEnv = getEnv('RAG_ENABLED');
  
  // RAG is enabled if explicitly set to true, or if database URL is provided and not explicitly disabled
  const ragEnabled = config.ragEnabled ?? (ragEnabledEnv === 'true' || (ragEnabledEnv !== 'false' && !!databaseUrl));

  console.log('[agentic-kit] RAG config:', {
    ragEnabled,
    ragEnabledEnv,
    hasDatabaseUrl: !!databaseUrl,
    configRagEnabled: config.ragEnabled,
    configDatabaseUrl: config.databaseUrl ? '[set]' : undefined,
  });

  const kit = new AgentKit();

  if (ragEnabled && databaseUrl) {
    console.log('[agentic-kit] Initializing in RAG mode with database context retrieval');
    kit.addProvider(new RAGProvider({
      databaseUrl,
      ollamaHost,
      embeddingModel: config.embeddingModel || getEnv('RAG_EMBEDDING_MODEL') || 'nomic-embed-text',
      chatModel: config.chatModel || getEnv('RAG_CHAT_MODEL') || 'llama3.2',
      similarityThreshold: config.similarityThreshold || parseFloat(getEnv('RAG_SIMILARITY_THRESHOLD') || '0.5'),
      contextLimit: config.contextLimit || parseInt(getEnv('RAG_CONTEXT_LIMIT') || '5', 10),
      schema: config.schema || getEnv('RAG_SCHEMA') || 'intelligence',
    }));
  } else {
    console.log('[agentic-kit] Initializing in direct Ollama mode (no RAG)');
    kit.addProvider(new OllamaProvider({
      baseUrl: ollamaHost,
      defaultModel: config.chatModel || getEnv('RAG_CHAT_MODEL') || 'llama3.2',
    }));
  }

  return kit;
}
