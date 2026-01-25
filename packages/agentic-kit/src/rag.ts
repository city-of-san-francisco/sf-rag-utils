import fetch from 'cross-fetch';
import type { AgentProvider, GenerateInput, StreamCallbacks, Message } from './types';

interface OllamaChatResponse {
  model: string;
  created_at: string;
  message: {
    role: string;
    content: string;
  };
  done: boolean;
}

interface OllamaEmbeddingResponse {
  embedding: number[];
}

export interface RAGConfig {
  databaseUrl: string;
  ollamaHost?: string;
  embeddingModel?: string;
  chatModel?: string;
  similarityThreshold?: number;
  contextLimit?: number;
  schema?: string;
}

const formatVector = (embedding: number[]): string => `[${embedding.join(',')}]`;

export class RAGProvider implements AgentProvider {
  readonly name = 'rag';
  private databaseUrl: string;
  private ollamaHost: string;
  private embeddingModel: string;
  private chatModel: string;
  private similarityThreshold: number;
  private contextLimit: number;
  private schema: string;

  constructor(config: RAGConfig) {
    this.databaseUrl = config.databaseUrl;
    this.ollamaHost = config.ollamaHost || 'http://localhost:11434';
    this.embeddingModel = config.embeddingModel || 'nomic-embed-text';
    this.chatModel = config.chatModel || 'llama3.2';
    this.similarityThreshold = config.similarityThreshold || 0.5;
    this.contextLimit = config.contextLimit || 5;
    this.schema = config.schema || 'intelligence';
  }

  private async generateEmbedding(text: string): Promise<number[]> {
    const response = await fetch(`${this.ollamaHost}/api/embeddings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: this.embeddingModel, prompt: text }),
    });

    if (!response.ok) {
      throw new Error(`Failed to generate embedding: ${response.statusText}`);
    }

    const data: OllamaEmbeddingResponse = await response.json();
    return data.embedding;
  }

  private async retrieveContext(query: string): Promise<string> {
    const embedding = await this.generateEmbedding(query);

    // Use fetch to call a RAG API endpoint instead of direct database connection
    // This allows the provider to work in browser environments
    const ragApiUrl = process.env.RAG_API_URL || process.env.NEXT_PUBLIC_RAG_API_URL;
    
    if (ragApiUrl) {
      const response = await fetch(`${ragApiUrl}/api/rag/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          embedding: formatVector(embedding),
          limit: this.contextLimit,
          threshold: this.similarityThreshold,
          schema: this.schema,
        }),
      });

      if (!response.ok) {
        console.warn('RAG search failed, proceeding without context');
        return '';
      }

      const data = await response.json();
      return data.context || '';
    }

    // If no RAG API URL, return empty context (direct DB access would need server-side code)
    console.warn('RAG_API_URL not configured, proceeding without context');
    return '';
  }

  async generate(input: GenerateInput): Promise<string> {
    console.log('[agentic-kit] RAG mode: generating response with context retrieval');
    const context = await this.retrieveContext(input.prompt);
    console.log(`[agentic-kit] RAG context retrieved: ${context ? `${context.length} chars` : 'none'}`);

    const response = await fetch(`${this.ollamaHost}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: input.model || this.chatModel,
        messages: this.buildMessages(input.messages || [], input.prompt, context),
        stream: false,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Chat failed: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data: OllamaChatResponse = await response.json();
    return data.message.content;
  }

  async generateStream(input: GenerateInput, callbacks: StreamCallbacks): Promise<void> {
    console.log('[agentic-kit] RAG mode: streaming response with context retrieval');
    callbacks.onStateChange?.('thinking');

    const context = await this.retrieveContext(input.prompt);
    console.log(`[agentic-kit] RAG context retrieved: ${context ? `${context.length} chars` : 'none'}`);

    const response = await fetch(`${this.ollamaHost}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: input.model || this.chatModel,
        messages: this.buildMessages(input.messages || [], input.prompt, context),
        stream: true,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      const error = new Error(`Chat stream failed: ${response.status} ${response.statusText} - ${errorText}`);
      callbacks.onStateChange?.('error');
      callbacks.onError?.(error);
      throw error;
    }

    await this.processStream(response, callbacks);
  }

  private buildMessages(
    messages: Message[],
    prompt: string,
    context: string
  ): Array<{ role: string; content: string }> {
    const systemMessage = messages.find(m => m.role === 'system');
    const conversationMessages = messages.filter(m => m.role !== 'system');

    const systemContent = systemMessage?.content || 'You are a helpful assistant.';
    const contextualSystem = context
      ? `${systemContent}\n\nUse the following context to answer questions. If the context doesn't contain relevant information, say so.\n\nContext:\n${context}`
      : systemContent;

    return [
      { role: 'system', content: contextualSystem },
      ...conversationMessages.map(m => ({ role: m.role, content: m.content })),
      { role: 'user', content: prompt },
    ];
  }

  private async processStream(response: Response, callbacks: StreamCallbacks): Promise<void> {
    const reader = response.body?.getReader();
    if (!reader) {
      throw new Error('Failed to get response reader');
    }

    callbacks.onStateChange?.('streaming');

    const decoder = new TextDecoder();
    let fullResponse = '';
    let done = false;

    while (!done) {
      const result = await reader.read();
      done = result.done;
      if (done) break;

      const chunk = decoder.decode(result.value);
      const lines = chunk.split('\n').filter(Boolean);

      for (const line of lines) {
        try {
          const data: OllamaChatResponse = JSON.parse(line);
          if (data.message?.content) {
            fullResponse += data.message.content;
            callbacks.onToken?.(data.message.content);
          }
        } catch {
          // Skip malformed JSON lines
        }
      }
    }

    callbacks.onStateChange?.('complete');
    callbacks.onComplete?.(fullResponse);
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.ollamaHost}/api/tags`);
      return response.ok;
    } catch {
      return false;
    }
  }
}

export function createRAGProvider(config: RAGConfig): RAGProvider {
  return new RAGProvider(config);
}
