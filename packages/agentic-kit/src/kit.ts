import type { AgentProvider, GenerateInput, StreamCallbacks, AgentKitConfig } from './types';

export class AgentKit {
  private providers: Map<string, AgentProvider> = new Map();
  private currentProvider?: AgentProvider;

  constructor(config?: AgentKitConfig) {
    if (config?.providers) {
      for (const provider of config.providers) {
        this.addProvider(provider);
      }
    }
    if (config?.defaultProvider) {
      this.setProvider(config.defaultProvider);
    }
  }

  addProvider(provider: AgentProvider): this {
    this.providers.set(provider.name, provider);
    if (!this.currentProvider) {
      this.currentProvider = provider;
    }
    return this;
  }

  setProvider(name: string): this {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(`Provider '${name}' not found. Available: ${this.listProviders().join(', ')}`);
    }
    this.currentProvider = provider;
    return this;
  }

  getProvider(name?: string): AgentProvider | undefined {
    if (name) {
      return this.providers.get(name);
    }
    return this.currentProvider;
  }

  getCurrentProvider(): AgentProvider | undefined {
    return this.currentProvider;
  }

  listProviders(): string[] {
    return Array.from(this.providers.keys());
  }

  async generate(input: GenerateInput): Promise<string> {
    if (!this.currentProvider) {
      throw new Error('No provider configured. Add a provider first.');
    }
    return this.currentProvider.generate(input);
  }

  async generateStream(input: GenerateInput, callbacks: StreamCallbacks): Promise<void> {
    if (!this.currentProvider) {
      throw new Error('No provider configured. Add a provider first.');
    }
    return this.currentProvider.generateStream(input, callbacks);
  }

  async isAvailable(): Promise<boolean> {
    if (!this.currentProvider) {
      return false;
    }
    if (this.currentProvider.isAvailable) {
      return this.currentProvider.isAvailable();
    }
    return true;
  }
}

export function createAgentKit(config?: AgentKitConfig): AgentKit {
  return new AgentKit(config);
}
