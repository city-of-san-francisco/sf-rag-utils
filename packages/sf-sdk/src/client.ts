export interface SFClientConfig {
  endpoint: string;
  headers?: Record<string, string>;
}

export interface SFClient {
  endpoint: string;
  headers: Record<string, string>;
}

export function createClient(config: SFClientConfig): SFClient {
  return {
    endpoint: config.endpoint,
    headers: config.headers || {},
  };
}
