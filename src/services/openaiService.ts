import { OpenAIClient } from '@azure/openai';
import { AzureKeyCredential } from '@azure/core-auth';
import { DefaultAzureCredential } from '@azure/identity';
import { SearchResult, ChatMessage } from '../types';
import { config } from '../config';
import { Logger } from '../utils/logger';

export class OpenAIService {
  private openAIClient?: OpenAIClient;
  private deploymentName: string = '';

  constructor() {
    if (config.openAI) {
      if (config.openAI.apiKey) {
        const credential = new AzureKeyCredential(config.openAI.apiKey);
        this.openAIClient = new OpenAIClient(
          config.openAI.endpoint!,
          credential,
          {
            apiVersion: config.openAI.apiVersion
          }
        );
      } else {
        const credential = new DefaultAzureCredential();
        this.openAIClient = new OpenAIClient(
          config.openAI.endpoint!,
          credential,
          {
            apiVersion: config.openAI.apiVersion
          }
        );
      }
      
      this.deploymentName = config.openAI.deploymentName || 'gpt-4';
    } else {
      Logger.warn('OpenAI configuration not provided. Chat responses will be basic.');
    }
  }

  async generateResponse(
    userQuery: string, 
    searchResults: SearchResult[], 
    conversationHistory: ChatMessage[] = []
  ): Promise<string> {
    if (!this.openAIClient) {
      return this.generateBasicResponse(userQuery, searchResults);
    }

    try {
      const context = this.buildContext(searchResults);
      const systemPrompt = this.buildSystemPrompt();
      const userPrompt = this.buildUserPrompt(userQuery, context);
      
      const messages = [
        { role: 'system' as const, content: systemPrompt },
        ...conversationHistory.slice(-4).map(msg => ({
          role: msg.role as 'user' | 'assistant',
          content: msg.content
        })),
        { role: 'user' as const, content: userPrompt }
      ];

      Logger.info('Generating AI response');
      
      const response = await this.openAIClient.getChatCompletions(
        this.deploymentName,
        messages,
        {
          temperature: 0.3,
          maxTokens: 1000,
          topP: 0.95,
          frequencyPenalty: 0,
          presencePenalty: 0
        }
      );

      const aiResponse = response.choices[0]?.message?.content || 
        'I apologize, but I could not generate a response at this time.';
      
      Logger.info('AI response generated successfully');
      return aiResponse;
      
    } catch (error) {
      Logger.error('Error generating AI response:', error);
      return this.generateBasicResponse(userQuery, searchResults);
    }
  }

  async generateEmbedding(text: string): Promise<number[]> {
    if (!this.openAIClient) {
      throw new Error('OpenAI client not configured');
    }

    try {
      Logger.info('Generating text embedding');
      
      const response = await this.openAIClient.getEmbeddings(
        'text-embedding-ada-002', // or your embedding model deployment name
        [text]
      );

      const embedding = response.data[0]?.embedding;
      if (!embedding) {
        throw new Error('No embedding returned from OpenAI');
      }

      Logger.info('Text embedding generated successfully');
      return embedding;
      
    } catch (error) {
      Logger.error('Error generating embedding:', error);
      throw new Error('Failed to generate text embedding');
    }
  }

  private buildSystemPrompt(): string {
    return `You are an AI assistant that helps users find information from documents. 
Your role is to provide accurate, helpful responses based on the provided context from search results.

Guidelines:
1. Base your responses primarily on the provided context
2. If the context doesn't contain enough information, acknowledge this limitation
3. Be concise but comprehensive
4. Use a helpful and professional tone
5. When referring to sources, mention them naturally in your response
6. If you're unsure about something, express appropriate uncertainty`;
  }

  private buildUserPrompt(userQuery: string, context: string): string {
    return `User Question: ${userQuery}

Context from search results:
${context}

Please provide a helpful response based on the context above. If the context doesn't contain sufficient information to answer the question, please let the user know what additional information might be needed.`;
  }

  private buildContext(searchResults: SearchResult[]): string {
    if (searchResults.length === 0) {
      return 'No relevant documents found.';
    }

    return searchResults
      .slice(0, 5) // Use top 5 results
      .map((result, index) => {
        const title = result.title || 'Untitled Document';
        const content = result.content.substring(0, 500); // Limit content length
        return `[Source ${index + 1}: ${title}]\n${content}${result.content.length > 500 ? '...' : ''}\n`;
      })
      .join('\n');
  }

  private generateBasicResponse(userQuery: string, searchResults: SearchResult[]): string {
    if (searchResults.length === 0) {
      return `I searched for information about "${userQuery}" but couldn't find any relevant documents. Please try rephrasing your question or check if the documents you're looking for have been indexed.`;
    }

    const topResult = searchResults[0];
    const summary = topResult.content.substring(0, 300) + (topResult.content.length > 300 ? '...' : '');
    
    return `Based on your search for "${userQuery}", I found ${searchResults.length} relevant document${searchResults.length > 1 ? 's' : ''}. 

Here's information from the most relevant result titled "${topResult.title}":

${summary}

${searchResults.length > 1 ? `I also found ${searchResults.length - 1} other related document${searchResults.length > 2 ? 's' : ''} that might be helpful.` : ''}`;
  }

  isConfigured(): boolean {
    return this.openAIClient !== undefined;
  }
}
