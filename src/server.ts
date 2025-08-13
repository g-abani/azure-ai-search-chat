import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { config } from './config';
import { SearchService } from './services/searchService';
import { OpenAIService } from './services/openaiService';
import { EvaluationService, EvaluationInput } from './services/evaluationService';
import { ChatRequest, ChatResponse, ChatMessage } from './types';
import { Logger } from './utils/logger';
import { generateId, sanitizeInput } from './utils/helpers';

class ChatServer {
  private app: express.Application;
  private searchService: SearchService;
  private openAIService: OpenAIService;
  private evaluationService: EvaluationService;
  private conversations: Map<string, ChatMessage[]> = new Map();

  constructor() {
    this.app = express();
    this.searchService = new SearchService();
    this.openAIService = new OpenAIService();
    this.evaluationService = new EvaluationService();
    this.initializeMiddleware();
    this.initializeRoutes();
  }

  private initializeMiddleware(): void {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
    }));

    // CORS configuration
    this.app.use(cors({
      origin: config.allowedOrigins,
      credentials: true
    }));

    // Logging
    if (config.nodeEnv !== 'test') {
      this.app.use(morgan('combined'));
    }

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Static files
    this.app.use(express.static(path.join(__dirname, '../public')));
  }

  private initializeRoutes(): void {
    // Health check endpoint
    this.app.get('/health', (req, res) => {
      res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        openAI: this.openAIService.isConfigured()
      });
    });

    // Debug endpoint to check available fields
    this.app.get('/api/debug/fields', async (req, res) => {
      try {
        const testSearch = await this.searchService.search('*', { top: 1 });
        res.json({
          success: true,
          sampleDocument: testSearch[0] || null,
          message: 'Check server logs for available fields'
        });
      } catch (error) {
        Logger.error('Error in debug fields endpoint:', error);
        res.status(500).json({ 
          error: 'Failed to get field information',
          details: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    });

    // Main chat endpoint
    this.app.post('/api/chat', async (req, res) => {
      try {
        const chatRequest: ChatRequest = req.body;
        const { message, conversationId, includeHistory } = chatRequest;

        if (!message || message.trim().length === 0) {
          res.status(400).json({ 
            error: 'Message is required and cannot be empty' 
          });
          return;
        }

        const sanitizedMessage = sanitizeInput(message);
        const convId = conversationId || generateId();
        
        Logger.info(`Processing chat request: "${sanitizedMessage}"`);

        // Get conversation history if requested
        const history = includeHistory ? 
          (this.conversations.get(convId) || []) : [];

        // Perform search
        const searchResults = await this.searchService.hybridSearch(
          sanitizedMessage,
          undefined, // Vector will be generated if OpenAI is configured
          { top: 10 }
        );

        // Generate AI response
        const aiResponse = await this.openAIService.generateResponse(
          sanitizedMessage,
          searchResults,
          history
        );

        // Create response
        const response: ChatResponse = {
          response: aiResponse,
          sources: searchResults,
          conversationId: convId,
          timestamp: new Date()
        };

        // Store conversation
        const userMessage: ChatMessage = {
          id: generateId(),
          content: sanitizedMessage,
          role: 'user',
          timestamp: new Date()
        };

        const assistantMessage: ChatMessage = {
          id: generateId(),
          content: aiResponse,
          role: 'assistant',
          timestamp: new Date(),
          sources: searchResults
        };

        if (!this.conversations.has(convId)) {
          this.conversations.set(convId, []);
        }

        this.conversations.get(convId)!.push(userMessage, assistantMessage);

        // Keep only last 20 messages per conversation
        const conversation = this.conversations.get(convId)!;
        if (conversation.length > 20) {
          this.conversations.set(convId, conversation.slice(-20));
        }

        Logger.info(`Chat response generated for conversation: ${convId}`);
        res.json(response);

      } catch (error) {
        Logger.error('Error processing chat request:', error);
        res.status(500).json({ 
          error: 'An error occurred while processing your request' 
        });
      }
    });

    // Search endpoint
    this.app.post('/api/search', async (req, res) => {
      try {
        const { query, options } = req.body;

        if (!query || query.trim().length === 0) {
          res.status(400).json({ 
            error: 'Query is required and cannot be empty' 
          });
          return;
        }

        const sanitizedQuery = sanitizeInput(query);
        Logger.info(`Processing search request: "${sanitizedQuery}"`);

        const searchResults = await this.searchService.search(
          sanitizedQuery,
          options || {}
        );

        res.json({
          query: sanitizedQuery,
          results: searchResults,
          count: searchResults.length,
          timestamp: new Date()
        });

      } catch (error) {
        Logger.error('Error processing search request:', error);
        res.status(500).json({ 
          error: 'An error occurred while processing your search' 
        });
      }
    });

    // Get conversation history
    this.app.get('/api/conversation/:id', (req, res) => {
      try {
        const { id } = req.params;
        const conversation = this.conversations.get(id) || [];
        
        res.json({
          conversationId: id,
          messages: conversation,
          count: conversation.length
        });

      } catch (error) {
        Logger.error('Error retrieving conversation:', error);
        res.status(500).json({ 
          error: 'An error occurred while retrieving the conversation' 
        });
      }
    });

    // Vector search endpoint
    this.app.post('/api/vector-search', async (req, res) => {
      try {
        const { text, options } = req.body;

        if (!text || text.trim().length === 0) {
          res.status(400).json({ 
            error: 'Text is required for vector search' 
          });
          return;
        }

        if (!this.openAIService.isConfigured()) {
          res.status(400).json({
            error: 'OpenAI service is not configured for vector search'
          });
          return;
        }

        const sanitizedText = sanitizeInput(text);
        Logger.info(`Processing vector search request: "${sanitizedText}"`);

        // Generate embedding
        const vector = await this.openAIService.generateEmbedding(sanitizedText);

        // Perform vector search
        const searchResults = await this.searchService.vectorSearch(
          vector,
          options || {}
        );

        res.json({
          query: sanitizedText,
          results: searchResults,
          count: searchResults.length,
          timestamp: new Date()
        });

      } catch (error) {
        Logger.error('Error processing vector search request:', error);
        res.status(500).json({ 
          error: 'An error occurred while processing your vector search' 
        });
      }
    });

    // Evaluation endpoints
    this.app.post('/api/evaluate', async (req, res) => {
      try {
        const { question, answer, context, expectedAnswer } = req.body;

        if (!question || !answer || !context) {
          res.status(400).json({
            error: 'Question, answer, and context are required'
          });
          return;
        }

        if (!this.evaluationService.isConfigured()) {
          res.status(400).json({
            error: 'Evaluation service is not configured (OpenAI required)'
          });
          return;
        }

        const evaluationInput: EvaluationInput = {
          question: sanitizeInput(question),
          answer: sanitizeInput(answer),
          context: context,
          expectedAnswer: expectedAnswer ? sanitizeInput(expectedAnswer) : undefined
        };

        const evaluation = await this.evaluationService.evaluateRAGResponse(evaluationInput);
        
        res.json({
          evaluation,
          timestamp: new Date()
        });

      } catch (error) {
        Logger.error('Error in evaluation endpoint:', error);
        res.status(500).json({
          error: 'An error occurred during evaluation'
        });
      }
    });

    // Quick evaluation endpoint (doesn't require OpenAI)
    this.app.post('/api/evaluate/quick', async (req, res) => {
      try {
        const { question, answer, context } = req.body;

        if (!question || !answer || !context) {
          res.status(400).json({
            error: 'Question, answer, and context are required'
          });
          return;
        }

        const evaluationInput: EvaluationInput = {
          question: sanitizeInput(question),
          answer: sanitizeInput(answer),
          context: context
        };

        const quickMetrics = await this.evaluationService.quickEvaluate(evaluationInput);
        
        res.json({
          metrics: quickMetrics,
          note: 'Quick evaluation using simple heuristics',
          timestamp: new Date()
        });

      } catch (error) {
        Logger.error('Error in quick evaluation endpoint:', error);
        res.status(500).json({
          error: 'An error occurred during quick evaluation'
        });
      }
    });

    // Batch evaluation endpoint
    this.app.post('/api/evaluate/batch', async (req, res) => {
      try {
        const { evaluations } = req.body;

        if (!evaluations || !Array.isArray(evaluations)) {
          res.status(400).json({
            error: 'Evaluations array is required'
          });
          return;
        }

        if (!this.evaluationService.isConfigured()) {
          res.status(400).json({
            error: 'Evaluation service is not configured (OpenAI required)'
          });
          return;
        }

        const sanitizedEvaluations = evaluations.map((evaluation: any) => ({
          question: sanitizeInput(evaluation.question),
          answer: sanitizeInput(evaluation.answer),
          context: evaluation.context,
          expectedAnswer: evaluation.expectedAnswer ? sanitizeInput(evaluation.expectedAnswer) : undefined
        }));

        const results = await this.evaluationService.batchEvaluate(sanitizedEvaluations);
        const aggregateMetrics = this.evaluationService.calculateAggregateMetrics(results);
        
        res.json({
          individual_results: results,
          aggregate_metrics: aggregateMetrics,
          total_count: results.length,
          timestamp: new Date()
        });

      } catch (error) {
        Logger.error('Error in batch evaluation endpoint:', error);
        res.status(500).json({
          error: 'An error occurred during batch evaluation'
        });
      }
    });

    // Serve the main page
    this.app.get('/', (req, res) => {
      res.sendFile(path.join(__dirname, '../public/index.html'));
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({ error: 'Route not found' });
    });
  }

  public start(): void {
    this.app.listen(config.port, () => {
      Logger.info(`🚀 Server is running on port ${config.port}`);
      Logger.info(`📊 Environment: ${config.nodeEnv}`);
      Logger.info(`🔍 Azure Search Index: ${config.azureSearch.indexName}`);
      Logger.info(`🤖 OpenAI Configured: ${this.openAIService.isConfigured()}`);
      Logger.info(`🌐 Access the app at: http://localhost:${config.port}`);
    });
  }
}

// Start the server
const server = new ChatServer();
server.start();

export default ChatServer;
