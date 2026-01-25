export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatRequest {
  messages: Message[];
  model?: string;
  stream?: boolean;
}

export interface ChatResponse {
  content: string;
  done: boolean;
}

export interface StreamCallbacks {
  onToken?: (token: string) => void;
  onComplete?: (fullResponse: string) => void;
  onError?: (error: Error) => void;
}

export interface AIProvider {
  name: string;
  chat(request: ChatRequest): Promise<string>;
  chatStream(request: ChatRequest, callbacks: StreamCallbacks): Promise<void>;
}

export interface AIProviderConfig {
  provider: 'ollama' | 'sf-ai' | 'mock';
  baseUrl?: string;
  model?: string;
  apiKey?: string;
}
