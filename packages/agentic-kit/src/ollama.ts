import fetch from 'cross-fetch';
import type { AgentProvider, GenerateInput, StreamCallbacks, Message } from './types';

interface OllamaResponse {
  model: string;
  created_at: string;
  response: string;
  done: boolean;
}

interface OllamaChatResponse {
  model: string;
  created_at: string;
  message: {
    role: string;
    content: string;
  };
  done: boolean;
}

interface OllamaTagsResponse {
  models?: Array<{
    name: string;
    model: string;
    modified_at: string;
    size: number;
  }>;
}

export interface OllamaConfig {
  baseUrl?: string;
  defaultModel?: string;
}

export class OllamaProvider implements AgentProvider {
  readonly name = 'ollama';
  private baseUrl: string;
  private defaultModel: string;

  constructor(config: OllamaConfig = {}) {
    this.baseUrl = config.baseUrl || 'http://localhost:11434';
    this.defaultModel = config.defaultModel || 'llama3.2';
  }

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${this.baseUrl}/api/tags`);
      return response.ok;
    } catch {
      return false;
    }
  }

  async listModels(): Promise<string[]> {
    const response = await fetch(`${this.baseUrl}/api/tags`);
    if (!response.ok) {
      throw new Error(`Failed to list models: ${response.status} ${response.statusText}`);
    }
    const data: OllamaTagsResponse = await response.json();
    return data.models?.map(m => m.name) || [];
  }

  async generate(input: GenerateInput): Promise<string> {
    console.log('[agentic-kit] Direct Ollama mode: generating response (no RAG context)');
    const model = input.model || this.defaultModel;

    if (input.messages && input.messages.length > 0) {
      return this.generateChat(input.messages, model, input.options);
    }

    const fullPrompt = input.context
      ? `Context: ${input.context}\n\nQuestion: ${input.prompt}\n\nAnswer:`
      : input.prompt;

    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: fullPrompt,
        stream: false,
        ...input.options,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Generate failed: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data: OllamaResponse = await response.json();
    return data.response;
  }

  private async generateChat(messages: Message[], model: string, options?: Record<string, unknown>): Promise<string> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        stream: false,
        ...options,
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
    console.log('[agentic-kit] Direct Ollama mode: streaming response (no RAG context)');
    const model = input.model || this.defaultModel;

    callbacks.onStateChange?.('thinking');

    if (input.messages && input.messages.length > 0) {
      return this.generateChatStream(input.messages, model, callbacks, input.options);
    }

    const fullPrompt = input.context
      ? `Context: ${input.context}\n\nQuestion: ${input.prompt}\n\nAnswer:`
      : input.prompt;

    const response = await fetch(`${this.baseUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt: fullPrompt,
        stream: true,
        ...input.options,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      const error = new Error(`Stream failed: ${response.status} ${response.statusText} - ${errorText}`);
      callbacks.onStateChange?.('error');
      callbacks.onError?.(error);
      throw error;
    }

    await this.processStream(response, callbacks);
  }

  private async generateChatStream(
    messages: Message[],
    model: string,
    callbacks: StreamCallbacks,
    options?: Record<string, unknown>
  ): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: messages.map(m => ({ role: m.role, content: m.content })),
        stream: true,
        ...options,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      const error = new Error(`Chat stream failed: ${response.status} ${response.statusText} - ${errorText}`);
      callbacks.onStateChange?.('error');
      callbacks.onError?.(error);
      throw error;
    }

    await this.processChatStream(response, callbacks);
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
          const data: OllamaResponse = JSON.parse(line);
          if (data.response) {
            fullResponse += data.response;
            callbacks.onToken?.(data.response);
          }
        } catch {
          // Skip malformed JSON lines
        }
      }
    }

    callbacks.onStateChange?.('complete');
    callbacks.onComplete?.(fullResponse);
  }

  private async processChatStream(response: Response, callbacks: StreamCallbacks): Promise<void> {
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
}

export function createOllamaProvider(config?: OllamaConfig): OllamaProvider {
  return new OllamaProvider(config);
}
