import dotenv from 'dotenv';
import { AppConfig } from '../types';

dotenv.config();

const requiredEnvVars = [
  'AZURE_SEARCH_ENDPOINT',
  'AZURE_SEARCH_INDEX_NAME'
];

// Validate required environment variables
const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
if (missingVars.length > 0) {
  throw new Error(`Missing required environment variables: ${missingVars.join(', ')}`);
}

export const config: AppConfig = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  allowedOrigins: (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(','),
  
  azureSearch: {
    endpoint: process.env.AZURE_SEARCH_ENDPOINT!,
    indexName: process.env.AZURE_SEARCH_INDEX_NAME!,
    apiKey: process.env.AZURE_SEARCH_API_KEY
  },
  
  openAI: process.env.AZURE_OPENAI_ENDPOINT ? {
    endpoint: process.env.AZURE_OPENAI_ENDPOINT,
    apiKey: process.env.AZURE_OPENAI_API_KEY,
    deploymentName: process.env.AZURE_OPENAI_DEPLOYMENT_NAME,
    apiVersion: process.env.AZURE_OPENAI_API_VERSION || '2024-02-01'
  } : undefined
};

export default config;
