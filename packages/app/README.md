# @sf-ai/app

A Next.js chat application powered by `@sf-ai/agentic-kit` for AI-powered conversations with pluggable providers.

## Quick Start

```bash
# Install dependencies
pnpm install

# Start the development server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) to see the chat interface.

## Prerequisites

By default, the app uses Ollama for local LLM inference. Make sure you have:

1. **Ollama installed and running**
   ```bash
   # Install Ollama (macOS)
   brew install ollama
   
   # Start Ollama server
   ollama serve
   ```

2. **A model pulled**
   ```bash
   # Pull the default model
   ollama pull llama3.2
   
   # Or use another model
   ollama pull mistral
   ollama pull codellama
   ```

## Using the Agentic Kit

The app uses `@sf-ai/agentic-kit` for AI provider abstraction. Here's how it works:

### Basic Usage with useAgent Hook

```tsx
import { useAgent } from '../lib/ai/use-agent';

function ChatComponent() {
  const {
    messages,
    state,
    isLoading,
    sendMessage,
    clearMessages,
    streamingContent,
  } = useAgent({
    model: 'llama3.2',  // Change this to use a different model
  });

  // Send a message
  await sendMessage('Hello, how are you?');
}
```

### Changing the Model

Edit `src/app/page.tsx` to change the default model:

```tsx
const { messages, sendMessage, ... } = useAgent({
  model: 'mistral',        // Use Mistral instead
  // model: 'codellama',   // Or CodeLlama for coding tasks
  // model: 'llama3.2',    // Default
});
```

### Custom Ollama URL

If Ollama is running on a different host/port:

```tsx
const { messages, sendMessage, ... } = useAgent({
  baseUrl: 'http://192.168.1.100:11434',  // Custom Ollama URL
  model: 'llama3.2',
});
```

### Custom System Prompt

Customize the AI's behavior with a system prompt:

```tsx
const { messages, sendMessage, ... } = useAgent({
  model: 'llama3.2',
  systemPrompt: `You are a helpful assistant for San Francisco city services.
You have access to information about permits, public transit, and city events.
Always be concise and helpful.`,
});
```

## Creating Custom Adapters

The agentic-kit supports pluggable providers. Here's how to create custom adapters:

### Simple Adapter

```tsx
import { createAdapter, createAgentKit } from '@sf-ai/agentic-kit';

const myAdapter = createAdapter({
  name: 'my-custom-agent',
  generate: async (input) => {
    // Call your custom API
    const response = await fetch('https://my-api.com/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt: input.prompt }),
    });
    const data = await response.json();
    return data.text;
  },
  generateStream: async (input, callbacks) => {
    // Handle streaming responses
    callbacks.onStateChange?.('streaming');
    // ... stream tokens
    callbacks.onToken?.('Hello');
    callbacks.onComplete?.('Hello, world!');
  },
});

const kit = createAgentKit();
kit.addProvider(myAdapter);
```

### Fetch-Based Adapter

For REST APIs with a standard request/response pattern:

```tsx
import { createFetchAdapter } from '@sf-ai/agentic-kit';

const openaiAdapter = createFetchAdapter({
  name: 'openai',
  endpoint: 'https://api.openai.com/v1/chat/completions',
  headers: {
    'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
  },
  buildRequest: (input) => ({
    body: {
      model: 'gpt-4',
      messages: input.messages,
      stream: input.stream,
    },
  }),
  parseResponse: (response) => response.choices[0].message.content,
  parseStreamChunk: (chunk) => {
    const data = JSON.parse(chunk.replace('data: ', ''));
    return data.choices[0]?.delta?.content || null;
  },
});
```

### Callback-Based Adapter

For event-driven or WebSocket-based APIs:

```tsx
import { createCallbackAdapter } from '@sf-ai/agentic-kit';

const wsAdapter = createCallbackAdapter({
  name: 'websocket-agent',
  onGenerate: (input, respond, error) => {
    const ws = new WebSocket('wss://my-agent.com/chat');
    ws.onmessage = (event) => respond(event.data);
    ws.onerror = (err) => error(new Error('WebSocket error'));
    ws.send(JSON.stringify({ prompt: input.prompt }));
  },
  onGenerateStream: (input, token, complete, error) => {
    const ws = new WebSocket('wss://my-agent.com/chat');
    let fullResponse = '';
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.done) {
        complete(fullResponse);
      } else {
        fullResponse += data.token;
        token(data.token);
      }
    };
    ws.send(JSON.stringify({ prompt: input.prompt, stream: true }));
  },
});
```

## Integrating with RAG and Embeddings

To use the chat with your embeddings and RAG pipeline:

### 1. Create a RAG-Enhanced Adapter

```tsx
import { createAdapter } from '@sf-ai/agentic-kit';
import { createClient } from '@sf-ai/sdk';

const db = createClient({ endpoint: 'http://localhost:5000/graphql' });

const ragAdapter = createAdapter({
  name: 'sf-rag',
  generate: async (input) => {
    // 1. Generate embedding for the query
    const embeddingResponse = await fetch('http://localhost:11434/api/embeddings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'nomic-embed-text',
        prompt: input.prompt,
      }),
    });
    const { embedding } = await embeddingResponse.json();

    // 2. Search for similar documents using pgvector
    const results = await db.chunk.findMany({
      where: {
        embedding: { similarTo: embedding, threshold: 0.7 },
      },
      select: { content: true, documentId: true },
      take: 5,
    }).execute();

    // 3. Build context from retrieved chunks
    const context = results.map(r => r.content).join('\n\n');

    // 4. Generate response with context
    const response = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'llama3.2',
        prompt: `Context:\n${context}\n\nQuestion: ${input.prompt}\n\nAnswer:`,
        stream: false,
      }),
    });
    const data = await response.json();
    return data.response;
  },
});
```

### 2. Use in the App

Update `src/lib/ai/use-agent.ts` to use your RAG adapter:

```tsx
import { createAgentKit } from '@sf-ai/agentic-kit';
import { ragAdapter } from './rag-adapter';

const kit = createAgentKit();
kit.addProvider(ragAdapter);
kit.setProvider('sf-rag');
```

## RAG Mode (Retrieval-Augmented Generation)

The app supports RAG mode for contextual AI responses based on a knowledge base stored in PostgreSQL with pgvector.

### Quick Start with RAG

```bash
# 1. Set up the RAG database
./scripts/setup-rag-database.sh

# 2. Seed documents with embeddings
./scripts/seed-embeddings.sh ./path/to/documents

# 3. Check RAG status
./scripts/check-rag-status.sh

# 4. Configure environment
cp .env.example .env.local
# Edit .env.local with your settings

# 5. Start the app
pnpm dev
```

### RAG Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `RAG_ENABLED` | `true` (if `RAG_DATABASE_URL` set) | Enable RAG context retrieval |
| `RAG_DATABASE_URL` | - | PostgreSQL connection string |
| `OLLAMA_HOST` | `http://localhost:11434` | Ollama server URL |
| `RAG_EMBEDDING_MODEL` | `nomic-embed-text` | Model for embeddings |
| `RAG_CHAT_MODEL` | `llama3.2` | Model for chat |
| `RAG_SIMILARITY_THRESHOLD` | `0.5` | Minimum similarity score |
| `RAG_CONTEXT_LIMIT` | `5` | Max chunks to retrieve |
| `RAG_SCHEMA` | `intelligence` | PostgreSQL schema |

### Disabling RAG

To use direct Ollama without RAG context:

```bash
RAG_ENABLED=false
```

## Environment Variables

Create a `.env.local` file for configuration (see `.env.example`):

```env
# RAG Configuration
RAG_ENABLED=true
RAG_DATABASE_URL=postgres://postgres:postgres@localhost:5432/rag_dev

# Ollama configuration
OLLAMA_HOST=http://localhost:11434
RAG_CHAT_MODEL=llama3.2
RAG_EMBEDDING_MODEL=nomic-embed-text
```

## Available Scripts

```bash
pnpm dev      # Start development server
pnpm build    # Build for production
pnpm start    # Start production server
pnpm lint     # Run ESLint

# RAG Scripts
./scripts/setup-rag-database.sh      # Set up PostgreSQL with pgvector
./scripts/seed-embeddings.sh <dir>   # Seed documents from directory
./scripts/check-rag-status.sh        # Check RAG infrastructure status
```

## Project Structure

```
packages/app/
├── src/
│   ├── app/
│   │   ├── page.tsx        # Main chat page
│   │   ├── layout.tsx      # Root layout
│   │   └── globals.css     # Global styles
│   └── lib/
│       └── ai/
│           └── use-agent.ts # React hook for chat
├── package.json
└── README.md
```

## Related Packages

- `@sf-ai/agentic-kit` - AI provider abstraction layer
- `@sf-ai/sdk` - GraphQL SDK for SF database
- `@constructive-io/ui` - UI component library
