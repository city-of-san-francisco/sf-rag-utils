# @sf-ai/agentic-kit

Flexible AI agent abstraction kit with pluggable providers. Use Ollama/Llama locally for development, then swap to production backends without changing your code.

## Installation

```bash
pnpm add @sf-ai/agentic-kit
# or
npm install @sf-ai/agentic-kit
```

## Quick Start

```typescript
import { createOllamaKit } from '@sf-ai/agentic-kit';

const kit = createOllamaKit({
  baseUrl: 'http://localhost:11434',
  defaultModel: 'llama3.2',
});

// Non-streaming
const response = await kit.generate({
  model: 'llama3.2',
  prompt: 'Hello, how are you?',
});

// Streaming
await kit.generateStream(
  {
    model: 'llama3.2',
    prompt: 'Tell me a story',
    stream: true,
  },
  {
    onToken: (token) => process.stdout.write(token),
    onComplete: (fullResponse) => console.log('\nDone!'),
    onError: (error) => console.error('Error:', error),
  }
);
```

## Features

- **Ollama Provider**: Default provider for local LLM inference
- **Streaming Support**: Real-time token-by-token responses
- **Flexible Adapters**: Create custom adapters for any AI backend
- **Message History**: Support for conversation context
- **State Management**: Track agent state (idle, thinking, streaming, complete, error)

## Creating Custom Adapters

### Simple Adapter

```typescript
import { createAdapter } from '@sf-ai/agentic-kit';

const myAdapter = createAdapter({
  name: 'my-agent',
  generate: async (input) => {
    const response = await fetch('https://my-api.com/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt: input.prompt }),
    });
    return (await response.json()).text;
  },
});
```

### Fetch-Based Adapter

```typescript
import { createFetchAdapter } from '@sf-ai/agentic-kit';

const apiAdapter = createFetchAdapter({
  name: 'api-agent',
  endpoint: 'https://api.example.com/v1/chat',
  headers: { Authorization: 'Bearer token' },
  buildRequest: (input) => ({
    body: { model: input.model, messages: input.messages },
  }),
  parseResponse: (response) => response.choices[0].message.content,
});
```

### Callback-Based Adapter

```typescript
import { createCallbackAdapter } from '@sf-ai/agentic-kit';

const wsAdapter = createCallbackAdapter({
  name: 'websocket-agent',
  onGenerate: (input, respond, error) => {
    const ws = new WebSocket('wss://my-agent.com/chat');
    ws.onmessage = (event) => respond(event.data);
    ws.onerror = () => error(new Error('WebSocket error'));
    ws.send(JSON.stringify({ prompt: input.prompt }));
  },
});
```

## Managing Multiple Providers

```typescript
import { createAgentKit, OllamaProvider } from '@sf-ai/agentic-kit';

const kit = createAgentKit();

// Add providers
kit.addProvider(new OllamaProvider({ baseUrl: 'http://localhost:11434' }));
kit.addProvider(myCustomAdapter);

// Switch providers
kit.setProvider('my-agent');

// Use current provider
const response = await kit.generate({ model: 'gpt-4', prompt: 'Hello' });
```

## API Reference

### Types

```typescript
interface GenerateInput {
  model: string;
  prompt: string;
  messages?: Message[];
  stream?: boolean;
  context?: string;
  options?: Record<string, unknown>;
}

interface StreamCallbacks {
  onToken?: (token: string) => void;
  onComplete?: (fullResponse: string) => void;
  onError?: (error: Error) => void;
  onStateChange?: (state: AgentState) => void;
}

type AgentState = 'idle' | 'thinking' | 'streaming' | 'complete' | 'error';
```

## License

MIT
