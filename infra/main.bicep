targetScope = 'subscription'

@minLength(1)
@maxLength(64)
@description('Name of the environment (e.g., dev, staging, prod)')
param environmentName string

@minLength(1)
@description('Primary location for all resources')
param location string

@description('Name of the Azure AD app registration client ID')
param aadClientId string = ''

param tags object = {}

var abbrs = loadJsonContent('./abbreviations.json')
var resourceToken = toLower(uniqueString(subscription().id, environmentName, location))
var tagsWithEnv = union(tags, { 'azd-env-name': environmentName })

// Resource Group
resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-${environmentName}'
  location: location
  tags: tagsWithEnv
}

// Log Analytics Workspace
module logAnalytics 'modules/log-analytics.bicep' = {
  name: 'log-analytics'
  scope: rg
  params: {
    name: '${abbrs.operationalInsightsWorkspaces}${resourceToken}'
    location: location
    tags: tagsWithEnv
  }
}

// Cosmos DB
module cosmos 'modules/cosmos.bicep' = {
  name: 'cosmos'
  scope: rg
  params: {
    name: '${abbrs.documentDBDatabaseAccounts}${resourceToken}'
    location: location
    tags: tagsWithEnv
    databaseName: 'ai-notes'
    containerName: 'notes'
  }
}

// Azure AI Search
module search 'modules/search.bicep' = {
  name: 'search'
  scope: rg
  params: {
    name: '${abbrs.searchSearchServices}${resourceToken}'
    location: location
    tags: tagsWithEnv
  }
}

// Azure AI Services (OpenAI)
module aiServices 'modules/ai-services.bicep' = {
  name: 'ai-services'
  scope: rg
  params: {
    name: '${abbrs.cognitiveServicesAccounts}${resourceToken}'
    location: location
    tags: tagsWithEnv
  }
}

// Azure AI Foundry Hub & Project
module aiFoundry 'modules/ai-foundry.bicep' = {
  name: 'ai-foundry'
  scope: rg
  params: {
    hubName: 'aihub-${resourceToken}'
    projectName: 'aiproj-${resourceToken}'
    location: location
    tags: tagsWithEnv
    aiServicesId: aiServices.outputs.id
    aiServicesEndpoint: aiServices.outputs.endpoint
    searchServiceId: search.outputs.id
    logAnalyticsWorkspaceId: logAnalytics.outputs.id
  }
}

// Container Apps Environment & API App
module containerApps 'modules/container-apps.bicep' = {
  name: 'container-apps'
  scope: rg
  params: {
    envName: '${abbrs.appManagedEnvironments}${resourceToken}'
    appName: '${abbrs.appContainerApps}api-${resourceToken}'
    location: location
    tags: tagsWithEnv
    logAnalyticsWorkspaceId: logAnalytics.outputs.id
    cosmosEndpoint: cosmos.outputs.endpoint
    cosmosDatabaseName: 'ai-notes'
    cosmosContainerName: 'notes'
    searchEndpoint: search.outputs.endpoint
    aiProjectEndpoint: aiServices.outputs.endpoint
    cosmosAccountName: cosmos.outputs.accountName
    searchServiceName: search.outputs.name
    aiServicesName: aiServices.outputs.name
  }
}

// Static Web App
module staticWebApp 'modules/static-web-app.bicep' = {
  name: 'static-web-app'
  scope: rg
  params: {
    name: '${abbrs.webStaticSites}${resourceToken}'
    location: location
    tags: tagsWithEnv
    apiBaseUrl: containerApps.outputs.apiUrl
    aadClientId: aadClientId
  }
}

// Outputs for azd
output AZURE_LOCATION string = location
output AZURE_RESOURCE_GROUP string = rg.name
output AZURE_COSMOS_ENDPOINT string = cosmos.outputs.endpoint
output AZURE_SEARCH_ENDPOINT string = search.outputs.endpoint
output AZURE_AI_PROJECT_ENDPOINT string = aiServices.outputs.endpoint
output AZURE_CONTAINER_APP_URL string = containerApps.outputs.apiUrl
output AZURE_STATIC_WEB_APP_URL string = staticWebApp.outputs.url
output AZURE_AI_FOUNDRY_PROJECT_NAME string = aiFoundry.outputs.projectName
