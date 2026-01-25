'use client';

import { useCallback, useRef, useState } from 'react';

import type { AgentState, Message, StreamCallbacks } from '@sf-ai/agentic-kit';
import { createRAGKit } from '@sf-ai/agentic-kit';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

export interface UseAgentOptions {
  baseUrl?: string;
  model?: string;
  systemPrompt?: string;
  ragEnabled?: boolean;
  databaseUrl?: string;
}

export interface UseAgentReturn {
  messages: ChatMessage[];
  state: AgentState;
  isLoading: boolean;
  sendMessage: (content: string) => Promise<void>;
  clearMessages: () => void;
  streamingContent: string;
}

const defaultSystemPrompt = `You are the SF AI Assistant, a helpful assistant for the City of San Francisco. You help users with questions about city services, information, and general assistance. Be concise, helpful, and friendly.`;

export function useAgent(options: UseAgentOptions = {}): UseAgentReturn {
  const { baseUrl, model, systemPrompt = defaultSystemPrompt, ragEnabled, databaseUrl } = options;

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      role: 'assistant',
      content: "Hello! I'm the SF AI Assistant. How can I help you today?",
      timestamp: new Date(),
    },
  ]);
  const [state, setState] = useState<AgentState>('idle');
  const [streamingContent, setStreamingContent] = useState('');

  const kitRef = useRef(createRAGKit({
    ragEnabled,
    databaseUrl,
    ollamaHost: baseUrl,
    chatModel: model,
  }));

  const sendMessage = useCallback(
    async (content: string) => {
      if (!content.trim()) return;

      const userMessage: ChatMessage = {
        id: Date.now().toString(),
        role: 'user',
        content: content.trim(),
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setStreamingContent('');

      const conversationMessages: Message[] = [
        { role: 'system', content: systemPrompt },
        ...messages
          .filter((m) => m.role !== 'system')
          .map((m) => ({
            role: m.role as 'user' | 'assistant',
            content: m.content,
          })),
        { role: 'user', content: content.trim() },
      ];

      const callbacks: StreamCallbacks = {
        onToken: (token) => {
          setStreamingContent((prev) => prev + token);
        },
        onStateChange: (newState) => {
          setState(newState);
        },
        onComplete: (fullResponse) => {
          const assistantMessage: ChatMessage = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: fullResponse,
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, assistantMessage]);
          setStreamingContent('');
        },
        onError: (error) => {
          console.error('Agent error:', error);
          const errorMessage: ChatMessage = {
            id: (Date.now() + 1).toString(),
            role: 'assistant',
            content: `Sorry, I encountered an error: ${error.message}. Please make sure Ollama is running locally.`,
            timestamp: new Date(),
          };
          setMessages((prev) => [...prev, errorMessage]);
          setStreamingContent('');
        },
      };

      try {
        await kitRef.current.generateStream(
          {
            model: model || 'llama3.2',
            prompt: content.trim(),
            messages: conversationMessages,
            stream: true,
          },
          callbacks
        );
      } catch (error) {
        console.error('Failed to send message:', error);
        setState('error');
      }
    },
    [messages, model, systemPrompt]
  );

  const clearMessages = useCallback(() => {
    setMessages([
      {
        id: Date.now().toString(),
        role: 'assistant',
        content: "Hello! I'm the SF AI Assistant. How can I help you today?",
        timestamp: new Date(),
      },
    ]);
    setStreamingContent('');
    setState('idle');
  }, []);

  return {
    messages,
    state,
    isLoading: state === 'thinking' || state === 'streaming',
    sendMessage,
    clearMessages,
    streamingContent,
  };
}
