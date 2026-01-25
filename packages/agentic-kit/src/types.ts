export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface GenerateInput {
  model: string;
  prompt: string;
  messages?: Message[];
  stream?: boolean;
  context?: string;
  options?: Record<string, unknown>;
}

export interface StreamCallbacks {
  onToken?: (token: string) => void;
  onComplete?: (fullResponse: string) => void;
  onError?: (error: Error) => void;
  onStateChange?: (state: AgentState) => void;
}

export type AgentState = 'idle' | 'thinking' | 'streaming' | 'complete' | 'error';

export interface AgentProvider {
  readonly name: string;
  generate(input: GenerateInput): Promise<string>;
  generateStream(input: GenerateInput, callbacks: StreamCallbacks): Promise<void>;
  isAvailable?(): Promise<boolean>;
}

export interface AgentKitConfig {
  defaultProvider?: string;
  providers?: AgentProvider[];
}
