# Azure AI Search Chat Application

A modern Node.js/TypeScript chat application that demonstrates Azure AI Search vector indexing and search capabilities with an interactive web UI. This application provides both conversational AI responses and direct document search functionality.

![Azure AI Search Chat](https://img.shields.io/badge/Azure-AI%20Search-blue) ![Node.js](https://img.shields.io/badge/Node.js-18%2B-green) ![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue) ![Express](https://img.shields.io/badge/Express-4.18-lightgrey)

## 🚀 Features

### Core Functionality
- **Conversational AI Chat**: Get intelligent responses based on your indexed documents
- **Direct Document Search**: Search your documents directly with highlighted results  
- **Vector Search**: Semantic similarity search using embeddings
- **Hybrid Search**: Combines keyword and vector search for optimal results
- **Real-time Sources**: View relevant document sources for each response

### Search Capabilities
- **Semantic Search**: Uses Azure AI Search's semantic capabilities
- **Vector Embeddings**: Leverages Azure OpenAI embeddings for similarity search
- **Highlighted Results**: Shows matching text with highlights
- **Relevance Scoring**: Displays relevance scores for search results
- **Document Metadata**: Shows document metadata and properties

### User Interface
- **Modern Chat UI**: Clean, responsive design with dark/light themes
- **Dual Mode Operation**: Toggle between Chat and Search modes
- **Sources Sidebar**: Expandable sidebar showing all relevant sources
- **Real-time Loading**: Visual feedback during search operations
- **Error Handling**: Graceful error handling with user feedback

## 🏗️ Architecture

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Express API    │    │  Azure Services │
│   (HTML/CSS/JS) │◄──►│   (Node.js/TS)   │◄──►│                 │
│                 │    │                  │    │ • AI Search     │
│ • Chat UI       │    │ • Search Service │    │ • OpenAI        │
│ • Source View   │    │ • OpenAI Service │    │ • Embeddings    │
│ • Mode Toggle   │    │ • Chat API       │    │                 │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## 🛠️ Prerequisites

- **Node.js** 18.0 or higher
- **npm** or **yarn** package manager
- **Azure AI Search** service with indexed documents
- **Azure OpenAI** service (optional, for enhanced responses)

## 📦 Installation

1. **Clone or download the project**:
   ```bash
   cd /path/to/your/project
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Set up environment variables**:
   ```bash
   cp env.example .env
   ```

4. **Configure your environment variables** in `.env`:
   ```env
   # Required: Azure AI Search Configuration
   AZURE_SEARCH_ENDPOINT=https://your-search-service.search.windows.net
   AZURE_SEARCH_INDEX_NAME=your-index-name
   AZURE_SEARCH_API_KEY=your-search-api-key

   # Optional: Azure OpenAI Configuration (for enhanced responses)
   AZURE_OPENAI_ENDPOINT=https://your-openai-service.openai.azure.com
   AZURE_OPENAI_API_KEY=your-openai-api-key
   AZURE_OPENAI_DEPLOYMENT_NAME=your-chat-deployment-name
   AZURE_OPENAI_API_VERSION=2024-02-01

   # Server Configuration
   PORT=3000
   NODE_ENV=development
   ALLOWED_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
   ```

## 🚀 Quick Start

### Development Mode
```bash
# Build and start in development mode with auto-reload
npm run dev
```

### Production Mode
```bash
# Build the TypeScript code
npm run build

# Start the production server
npm start
```

The application will be available at `http://localhost:3000`.

## 🔧 Configuration

### Azure AI Search Setup

Your Azure AI Search index should contain documents with the following recommended fields:

```json
{
  "id": "string",
  "content": "string",
  "title": "string", 
  "contentVector": "Collection(Edm.Single)",
  "metadata_storage_path": "string",
  "metadata_title": "string"
}
```

### Azure OpenAI Setup (Optional)

For enhanced chat responses, configure:
- **Chat Model**: GPT-4 or GPT-3.5-turbo deployment
- **Embedding Model**: text-embedding-ada-002 or text-embedding-3-large

## 📚 API Documentation

### Chat Endpoint
```http
POST /api/chat
Content-Type: application/json

{
  "message": "Your question here",
  "conversationId": "optional-conversation-id",
  "includeHistory": true
}
```

**Response:**
```json
{
  "response": "AI generated response",
  "sources": [/* array of relevant documents */],
  "conversationId": "conversation-id",
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

### Search Endpoint
```http
POST /api/search
Content-Type: application/json

{
  "query": "search query",
  "options": {
    "top": 10,
    "searchFields": ["content", "title"]
  }
}
```

### Vector Search Endpoint
```http
POST /api/vector-search
Content-Type: application/json

{
  "text": "text to find similar content",
  "options": {
    "top": 10
  }
}
```

### Health Check
```http
GET /health
```

## 🎯 Usage Examples

### Chat Mode
Ask natural language questions about your documents:
- "What are the main topics covered in the technical documentation?"
- "Summarize the key findings from the research papers"
- "How do I configure the authentication system?"

### Search Mode  
Search for specific information:
- "authentication configuration"
- "API endpoints"
- "error handling best practices"

### Vector Search
Find semantically similar content:
- "machine learning algorithms"
- "security implementation"
- "performance optimization"

## 🔍 Features in Detail

### Search Capabilities

1. **Hybrid Search**: Combines keyword and vector search
2. **Semantic Search**: Uses Azure AI Search semantic capabilities
3. **Highlighted Results**: Shows matching text with highlights
4. **Relevance Scoring**: Displays confidence scores
5. **Source Attribution**: Links responses to source documents

### Chat Features

1. **Conversation Memory**: Maintains context across messages
2. **Source Integration**: Shows relevant documents for each response
3. **Real-time Responses**: Streaming-like user experience
4. **Error Recovery**: Graceful fallbacks when services are unavailable

### User Interface

1. **Responsive Design**: Works on desktop and mobile
2. **Mode Switching**: Toggle between chat and search modes
3. **Source Sidebar**: Expandable view of all relevant sources
4. **Loading States**: Visual feedback during operations
5. **Error Handling**: User-friendly error messages

## 🧪 Testing

Test the application with different types of queries:

1. **Direct Questions**: "What is X?" or "How does Y work?"
2. **Comparative Queries**: "Compare X and Y"
3. **Summarization**: "Summarize the document about Z"
4. **Specific Searches**: Search for exact terms or phrases

## 📁 Project Structure

```
azure-ai-search-chat/
├── src/
│   ├── config/           # Configuration management
│   ├── services/         # Azure service integrations
│   ├── types/           # TypeScript type definitions
│   ├── utils/           # Utility functions
│   └── server.ts        # Main Express server
├── public/
│   ├── css/            # Stylesheets
│   ├── js/             # Frontend JavaScript
│   └── index.html      # Main HTML page
├── dist/               # Compiled TypeScript (generated)
├── package.json        # Dependencies and scripts
├── tsconfig.json       # TypeScript configuration
├── env.example         # Environment variables template
└── README.md          # This file
```

## 🔧 Troubleshooting

### Common Issues

1. **Search Service Connection**:
   - Verify `AZURE_SEARCH_ENDPOINT` and `AZURE_SEARCH_API_KEY`
   - Check if the search service is accessible
   - Ensure proper RBAC permissions if using managed identity

2. **Index Not Found**:
   - Verify `AZURE_SEARCH_INDEX_NAME` matches your index
   - Check if the index exists and has documents

3. **No Search Results**:
   - Verify your index has documents
   - Check if the document fields match expected schema
   - Test with simple keyword searches first

4. **OpenAI Errors**:
   - Verify OpenAI endpoint and API key
   - Check deployment name and model availability
   - Ensure sufficient quota for your deployment

### Performance Optimization

1. **Search Performance**:
   - Configure appropriate `top` values for searches
   - Use search fields to limit searchable content
   - Implement caching for frequently searched terms

2. **UI Performance**:
   - Limit conversation history length
   - Paginate search results for large result sets
   - Implement virtual scrolling for long conversations

## 🔒 Security Considerations

1. **Environment Variables**: Never commit `.env` files
2. **API Keys**: Use Azure Managed Identity when possible
3. **Input Validation**: All user inputs are sanitized
4. **CORS**: Configure allowed origins appropriately
5. **Rate Limiting**: Consider implementing rate limiting for production

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📞 Support

For support and questions:
- Check the troubleshooting section above
- Review Azure AI Search documentation
- Open an issue in the repository

## 🔗 References

- [Azure AI Search Documentation](https://docs.microsoft.com/en-us/azure/search/)
- [Azure OpenAI Service Documentation](https://docs.microsoft.com/en-us/azure/cognitive-services/openai/)
- [Azure AI Search Multimodal Sample](https://github.com/Azure-Samples/azure-ai-search-multimodal-sample)
- [Node.js Azure SDK Documentation](https://docs.microsoft.com/en-us/javascript/api/overview/azure/)

---

**Built with ❤️ for the Azure AI community**
