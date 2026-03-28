export const config = {
  port: parseInt(process.env.PORT || '3001', 10),
  cosmos: {
    endpoint: process.env.AZURE_COSMOS_ENDPOINT || '',
    databaseName: process.env.AZURE_COSMOS_DATABASE || 'ai-notes',
    containerName: process.env.AZURE_COSMOS_CONTAINER || 'notes',
  },
  search: {
    endpoint: process.env.AZURE_SEARCH_ENDPOINT || '',
    indexName: process.env.AZURE_SEARCH_INDEX || 'notes-index',
  },
  ai: {
    projectEndpoint: process.env.AZURE_AI_PROJECT_ENDPOINT || '',
    modelDeployment: process.env.AZURE_AI_MODEL_DEPLOYMENT || 'gpt-4o',
    embeddingDeployment: process.env.AZURE_AI_EMBEDDING_DEPLOYMENT || 'text-embedding-3-large',
  },
  speechRegion: process.env.AZURE_SPEECH_REGION || 'eastus2',
  speechResourceId: process.env.AZURE_SPEECH_RESOURCE_ID || '',
};
