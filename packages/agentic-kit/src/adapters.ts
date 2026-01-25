import type { AgentProvider, GenerateInput, StreamCallbacks } from './types';

export interface CustomAdapterConfig {
  name: string;
  generate: (input: GenerateInput) => Promise<string>;
  generateStream?: (input: GenerateInput, callbacks: StreamCallbacks) => Promise<void>;
  isAvailable?: () => Promise<boolean>;
}

export function createAdapter(config: CustomAdapterConfig): AgentProvider {
  return {
    name: config.name,
    generate: config.generate,
    generateStream: config.generateStream || createFallbackStream(config.generate),
    isAvailable: config.isAvailable,
  };
}

function createFallbackStream(
  generate: (input: GenerateInput) => Promise<string>
): (input: GenerateInput, callbacks: StreamCallbacks) => Promise<void> {
  return async (input: GenerateInput, callbacks: StreamCallbacks) => {
    callbacks.onStateChange?.('thinking');
    try {
      const response = await generate(input);
      callbacks.onStateChange?.('streaming');
      callbacks.onToken?.(response);
      callbacks.onStateChange?.('complete');
      callbacks.onComplete?.(response);
    } catch (error) {
      callbacks.onStateChange?.('error');
      callbacks.onError?.(error as Error);
      throw error;
    }
  };
}

export interface FetchAdapterConfig {
  name: string;
  endpoint: string;
  headers?: Record<string, string>;
  buildRequest: (input: GenerateInput) => {
    method?: string;
    body: unknown;
  };
  parseResponse: (response: unknown) => string;
  parseStreamChunk?: (chunk: string) => string | null;
  isStreamDone?: (chunk: string) => boolean;
}

export function createFetchAdapter(config: FetchAdapterConfig): AgentProvider {
  const generate = async (input: GenerateInput): Promise<string> => {
    const { method = 'POST', body } = config.buildRequest(input);
    
    const response = await fetch(config.endpoint, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...config.headers,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Request failed: ${response.status} ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();
    return config.parseResponse(data);
  };

  const generateStream = config.parseStreamChunk
    ? async (input: GenerateInput, callbacks: StreamCallbacks): Promise<void> => {
        callbacks.onStateChange?.('thinking');

        const { method = 'POST', body } = config.buildRequest({ ...input, stream: true });

        const response = await fetch(config.endpoint, {
          method,
          headers: {
            'Content-Type': 'application/json',
            ...config.headers,
          },
          body: JSON.stringify(body),
        });

        if (!response.ok) {
          const errorText = await response.text();
          const error = new Error(`Stream failed: ${response.status} ${response.statusText} - ${errorText}`);
          callbacks.onStateChange?.('error');
          callbacks.onError?.(error);
          throw error;
        }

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
            if (config.isStreamDone?.(line)) {
              done = true;
              break;
            }

            const token = config.parseStreamChunk!(line);
            if (token) {
              fullResponse += token;
              callbacks.onToken?.(token);
            }
          }
        }

        callbacks.onStateChange?.('complete');
        callbacks.onComplete?.(fullResponse);
      }
    : undefined;

  return createAdapter({
    name: config.name,
    generate,
    generateStream,
  });
}

export interface CallbackAdapterConfig {
  name: string;
  onGenerate: (
    input: GenerateInput,
    respond: (response: string) => void,
    error: (err: Error) => void
  ) => void;
  onGenerateStream?: (
    input: GenerateInput,
    token: (chunk: string) => void,
    complete: (fullResponse: string) => void,
    error: (err: Error) => void
  ) => void;
  isAvailable?: () => Promise<boolean>;
}

export function createCallbackAdapter(config: CallbackAdapterConfig): AgentProvider {
  const generate = (input: GenerateInput): Promise<string> => {
    return new Promise((resolve, reject) => {
      config.onGenerate(input, resolve, reject);
    });
  };

  const generateStream = config.onGenerateStream
    ? (input: GenerateInput, callbacks: StreamCallbacks): Promise<void> => {
        return new Promise((resolve, reject) => {
          callbacks.onStateChange?.('thinking');

          config.onGenerateStream!(
            input,
            (chunk: string) => {
              callbacks.onStateChange?.('streaming');
              callbacks.onToken?.(chunk);
            },
            (fullResponse: string) => {
              callbacks.onStateChange?.('complete');
              callbacks.onComplete?.(fullResponse);
              resolve();
            },
            (err: Error) => {
              callbacks.onStateChange?.('error');
              callbacks.onError?.(err);
              reject(err);
            }
          );
        });
      }
    : undefined;

  return createAdapter({
    name: config.name,
    generate,
    generateStream,
    isAvailable: config.isAvailable,
  });
}
