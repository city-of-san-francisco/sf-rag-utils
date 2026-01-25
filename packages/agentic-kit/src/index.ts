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

export function createOllamaKit(config?: OllamaConfig): AgentKit {
  const kit = new AgentKit();
  kit.addProvider(new OllamaProvider(config));
  return kit;
}
