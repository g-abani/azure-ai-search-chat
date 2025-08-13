export interface ChatMessage {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
  sources?: SearchResult[];
}

export interface SearchResult {
  id: string;
  content: string;
  title?: string;
  score: number;
  metadata?: Record<string, any>;
  highlights?: string[];
  imageUrl?: string;
}

export interface ChatRequest {
  message: string;
  conversationId?: string;
  includeHistory?: boolean;
}

export interface ChatResponse {
  response: string;
  sources: SearchResult[];
  conversationId: string;
  timestamp: Date;
}

export interface SearchOptions {
  top?: number;
  skip?: number;
  searchFields?: string[];
  filter?: string;
  orderBy?: string[];
  facets?: string[];
  highlightFields?: string[];
  vectorFields?: string[];
  vectorQueries?: VectorQuery[];
}

export interface VectorQuery {
  vector: number[];
  kNearestNeighborsCount: number;
  fields: string;
  exhaustive?: boolean;
}

export interface AzureSearchConfig {
  endpoint: string;
  indexName: string;
  apiKey?: string;
}

export interface OpenAIConfig {
  endpoint?: string;
  apiKey?: string;
  deploymentName?: string;
  apiVersion?: string;
}

export interface AppConfig {
  port: number;
  nodeEnv: string;
  allowedOrigins: string[];
  azureSearch: AzureSearchConfig;
  openAI?: OpenAIConfig;
}
