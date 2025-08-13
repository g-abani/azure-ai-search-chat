import { SearchClient, AzureKeyCredential } from '@azure/search-documents';
import { DefaultAzureCredential } from '@azure/identity';
import { SearchResult, SearchOptions, VectorQuery } from '../types';
import { config } from '../config';
import { Logger } from '../utils/logger';
import { extractHighlights } from '../utils/helpers';

export class SearchService {
  private searchClient: SearchClient<any>;
  private availableFields: string[] | null = null;
  private searchableFields: string[] = ['content_text', 'content', 'text', 'chunk', 'merged_content'];
  private highlightableFields: string[] = ['content_text', 'content', 'text', 'chunk', 'merged_content'];

  constructor() {
    const credential = config.azureSearch.apiKey 
      ? new AzureKeyCredential(config.azureSearch.apiKey)
      : new DefaultAzureCredential();
    
    this.searchClient = new SearchClient(
      config.azureSearch.endpoint,
      config.azureSearch.indexName,
      credential
    );
  }

  private async getAvailableFields(): Promise<string[]> {
    if (this.availableFields) {
      return this.availableFields;
    }

    try {
      // Try a minimal search to see what fields are returned
      const testSearch = await this.searchClient.search('*', { 
        top: 1,
        includeTotalCount: true 
      });
      
      Logger.info(`Total documents in index: ${testSearch.count || 'unknown'}`);
      
      for await (const result of testSearch.results) {
        this.availableFields = Object.keys(result.document);
        Logger.info(`Available fields in index: ${this.availableFields.join(', ')}`);
        Logger.info(`Sample document keys: ${Object.keys(result.document)}`);
        Logger.info(`Sample document: ${JSON.stringify(result.document, null, 2)}`);
        break;
      }
      
      // If no results, try with a different approach
      if (!this.availableFields || this.availableFields.length === 0) {
        Logger.warn('No documents found or no fields available, using default field names');
        this.availableFields = this.searchableFields;
      }
      
      return this.availableFields || [];
    } catch (error) {
      Logger.warn('Could not determine available fields, using defaults:', error);
      this.availableFields = this.searchableFields;
      return this.searchableFields;
    }
  }

  private async getSearchableField(): Promise<string> {
    const fields = await this.getAvailableFields();
    for (const field of this.searchableFields) {
      if (fields.includes(field)) {
        return field;
      }
    }
    return fields.length > 0 ? fields[0] : 'content';
  }

  private async getHighlightableFields(): Promise<string[]> {
    const fields = await this.getAvailableFields();
    const available = this.highlightableFields.filter(field => fields.includes(field));
    return available.length > 0 ? available : [];
  }

  async search(query: string, options: SearchOptions = {}): Promise<SearchResult[]> {
    try {
      Logger.info(`Performing search for query: "${query}"`);
      
      // Get available fields for highlighting
      const availableHighlightFields = await this.getHighlightableFields();
      const highlightFields = options.highlightFields?.filter(field => 
        availableHighlightFields.includes(field)
      ) || availableHighlightFields;

      const searchOptions: any = {
        top: options.top || 10,
        skip: options.skip || 0,
        searchFields: options.searchFields,
        filter: options.filter,
        orderBy: options.orderBy,
        facets: options.facets,
        queryType: 'simple' as const
      };

      // Only add highlight fields if we have valid ones
      if (highlightFields.length > 0) {
        searchOptions.highlightFields = highlightFields.join(',');
        searchOptions.highlightPreTag = '<mark>';
        searchOptions.highlightPostTag = '</mark>';
      }

      // Try to use semantic search, but fall back to simple search if it fails
      let searchResults;
      
      try {
        // First try with semantic search
        const semanticOptions = {
          ...searchOptions,
          queryType: 'semantic' as const,
          semanticSearchOptions: {
            configurationName: 'default'
          }
        };
        
        searchResults = await this.searchClient.search(query, semanticOptions);
        Logger.info('Using semantic search');
      } catch (semanticError) {
        Logger.warn('Semantic search not available, falling back to simple search');
        
        // Fall back to simple search
        const simpleOptions = {
          ...searchOptions,
          queryType: 'simple' as const
        };
        
        searchResults = await this.searchClient.search(query, simpleOptions);
        Logger.info('Using simple search');
      }
      const results: SearchResult[] = [];

      for await (const result of searchResults.results) {
        const searchResult: SearchResult = {
          id: result.document.content_id || result.document.text_document_id || result.document.id || '',
          content: this.extractContentField(result.document),
          title: this.extractTitleField(result.document),
          score: result.score || 0,
          metadata: this.extractMetadata(result.document),
          highlights: this.extractHighlightsFromResult(result, query),
          imageUrl: result.document.imageUrl || result.document.metadata_storage_path
        };
        
        results.push(searchResult);
      }

      Logger.info(`Search completed. Found ${results.length} results`);
      return results;
      
    } catch (error) {
      Logger.error('Error performing search:', error);
      throw new Error('Failed to perform search');
    }
  }

  async vectorSearch(
    vector: number[], 
    options: SearchOptions = {}
  ): Promise<SearchResult[]> {
    try {
      Logger.info('Performing vector search');
      
      const vectorQuery: VectorQuery = {
        vector,
        kNearestNeighborsCount: options.top || 10,
        fields: options.vectorFields?.[0] || 'content_embedding',
        exhaustive: false
      };

      // Get available fields for highlighting
      const availableHighlightFields = await this.getHighlightableFields();
      const highlightFields = options.highlightFields?.filter(field => 
        availableHighlightFields.includes(field)
      ) || availableHighlightFields;

      const searchOptions: any = {
        vectorQueries: [vectorQuery],
        top: options.top || 10,
        select: ['content_id', 'document_title', 'content_text', 'text_document_id', 'content_path']
      };

      // Only add highlight fields if we have valid ones
      if (highlightFields.length > 0) {
        searchOptions.highlightFields = highlightFields.join(',');
      }

      const searchResults = await this.searchClient.search('*', searchOptions);
      const results: SearchResult[] = [];

      for await (const result of searchResults.results) {
        const searchResult: SearchResult = {
          id: result.document.content_id || result.document.text_document_id || result.document.id || '',
          content: this.extractContentField(result.document),
          title: this.extractTitleField(result.document),
          score: result.score || 0,
          metadata: this.extractMetadata(result.document),
          highlights: result.highlights?.content || [],
          imageUrl: result.document.imageUrl || result.document.metadata_storage_path
        };
        
        results.push(searchResult);
      }

      Logger.info(`Vector search completed. Found ${results.length} results`);
      return results;
      
    } catch (error) {
      Logger.error('Error performing vector search:', error);
      throw new Error('Failed to perform vector search');
    }
  }

  async hybridSearch(
    query: string, 
    vector?: number[], 
    options: SearchOptions = {}
  ): Promise<SearchResult[]> {
    try {
      Logger.info(`Performing hybrid search for query: "${query}"`);
      
      // Get available fields for highlighting
      const availableHighlightFields = await this.getHighlightableFields();
      const highlightFields = options.highlightFields?.filter(field => 
        availableHighlightFields.includes(field)
      ) || availableHighlightFields;

      const searchOptions: any = {
        top: options.top || 10,
        skip: options.skip || 0,
        searchFields: options.searchFields,
        filter: options.filter,
        orderBy: options.orderBy,
        queryType: 'simple' as const
      };

      // Only add highlight fields if we have valid ones
      if (highlightFields.length > 0) {
        searchOptions.highlightFields = highlightFields.join(',');
        searchOptions.highlightPreTag = '<mark>';
        searchOptions.highlightPostTag = '</mark>';
      }

      // Add vector query if vector is provided
      if (vector && vector.length > 0) {
        const vectorQuery: VectorQuery = {
          vector,
          kNearestNeighborsCount: options.top || 10,
          fields: options.vectorFields?.[0] || 'content_embedding',
          exhaustive: false
        };
        searchOptions.vectorQueries = [vectorQuery];
      }

      // Try to use semantic search, but fall back to simple search if it fails
      let searchResults;
      
      try {
        // First try with semantic search
        const semanticOptions = {
          ...searchOptions,
          queryType: 'semantic' as const,
          semanticSearchOptions: {
            configurationName: 'default'
          }
        };
        
        searchResults = await this.searchClient.search(query, semanticOptions);
        Logger.info('Using semantic search for hybrid search');
      } catch (semanticError) {
        Logger.warn('Semantic search not available for hybrid search, falling back to simple search');
        
        // Fall back to simple search
        const simpleOptions = {
          ...searchOptions,
          queryType: 'simple' as const
        };
        
        searchResults = await this.searchClient.search(query, simpleOptions);
        Logger.info('Using simple search for hybrid search');
      }
      const results: SearchResult[] = [];

      for await (const result of searchResults.results) {
        const searchResult: SearchResult = {
          id: result.document.content_id || result.document.text_document_id || result.document.id || '',
          content: this.extractContentField(result.document),
          title: this.extractTitleField(result.document),
          score: result.score || 0,
          metadata: this.extractMetadata(result.document),
          highlights: this.extractHighlightsFromResult(result, query),
          imageUrl: result.document.imageUrl || result.document.metadata_storage_path
        };
        
        results.push(searchResult);
      }

      Logger.info(`Hybrid search completed. Found ${results.length} results`);
      return results;
      
    } catch (error) {
      Logger.error('Error performing hybrid search:', error);
      throw new Error('Failed to perform hybrid search');
    }
  }

  private extractMetadata(document: any): Record<string, any> {
    const metadata: Record<string, any> = {};
    
    Object.keys(document).forEach(key => {
      if (key.startsWith('metadata_')) {
        metadata[key.replace('metadata_', '')] = document[key];
      }
    });
    
    return metadata;
  }

  private extractContentField(document: any): string {
    // Try different possible content field names, prioritizing the actual field found
    return document.content_text || 
           document.content || 
           document.text || 
           document.chunk || 
           document.merged_content ||
           document.description ||
           '';
  }

  private extractTitleField(document: any): string {
    return document.document_title ||
           document.title || 
           document.metadata_title || 
           document.name ||
           document.filename ||
           'Untitled';
  }

  private extractHighlightsFromResult(result: any, query: string): string[] {
    // Check for highlights in any of the possible content fields
    if (result.highlights) {
      const highlightSources = ['content_text', 'content', 'text', 'chunk', 'merged_content'];
      for (const field of highlightSources) {
        if (result.highlights[field] && result.highlights[field].length > 0) {
          return result.highlights[field];
        }
      }
    }
    
    // Fallback to manual highlight extraction
    const content = this.extractContentField(result.document);
    return content ? extractHighlights(content, query) : [];
  }
}
