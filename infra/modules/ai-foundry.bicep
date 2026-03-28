param hubName string
param projectName string
param location string
param tags object = {}
param aiServicesId string
param aiServicesEndpoint string
param searchServiceId string
param logAnalyticsWorkspaceId string

// Storage account required by AI Foundry Hub
resource storageAccount 'Microsoft.Storage/storageAccounts@2023-05-01' = {
  name: replace('st${hubName}', '-', '')
  location: location
  tags: tags
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    accessTier: 'Hot'
    allowBlobPublicAccess: false
    minimumTlsVersion: 'TLS1_2'
  }
}

// Key Vault required by AI Foundry Hub
resource keyVault 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: take('kv-${hubName}', 24)
  location: location
  tags: tags
  properties: {
    tenantId: subscription().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
  }
}

// AI Foundry Hub (Azure AI Hub workspace)
resource hub 'Microsoft.MachineLearningServices/workspaces@2024-04-01' = {
  name: hubName
  location: location
  tags: tags
  kind: 'Hub'
  identity: {
    type: 'SystemAssigned'
  }
  sku: {
    name: 'Basic'
    tier: 'Basic'
  }
  properties: {
    friendlyName: 'AI Notes Hub'
    storageAccount: storageAccount.id
    keyVault: keyVault.id
  }
}

// AI Services connection
resource aiServicesConnection 'Microsoft.MachineLearningServices/workspaces/connections@2024-04-01' = {
  parent: hub
  name: 'ai-services'
  properties: {
    category: 'AIServices'
    target: aiServicesEndpoint
    authType: 'AAD'
    metadata: {
      ApiType: 'Azure'
      ResourceId: aiServicesId
    }
  }
}

// Search connection
resource searchConnection 'Microsoft.MachineLearningServices/workspaces/connections@2024-04-01' = {
  parent: hub
  name: 'ai-search'
  properties: {
    category: 'CognitiveSearch'
    target: 'https://${split(searchServiceId, '/')[8]}.search.windows.net'
    authType: 'AAD'
    metadata: {
      ApiType: 'Azure'
      ResourceId: searchServiceId
    }
  }
}

// AI Foundry Project
resource project 'Microsoft.MachineLearningServices/workspaces@2024-04-01' = {
  name: projectName
  location: location
  tags: tags
  kind: 'Project'
  identity: {
    type: 'SystemAssigned'
  }
  sku: {
    name: 'Basic'
    tier: 'Basic'
  }
  properties: {
    friendlyName: 'AI Notes Project'
    hubResourceId: hub.id
  }
}

output hubId string = hub.id
output projectId string = project.id
output projectName string = project.name
