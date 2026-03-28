# AI Notes App

A collaborative, AI-powered note-taking application built on Azure. Users can create rich-text notes organized in folders, share them with others, use voice input with AI rewriting, and chat with an AI agent that understands all their notes.

## Architecture

```
┌─────────────────────┐     ┌──────────────────────────┐
│  Azure Static Web   │────▶│  Azure Container Apps    │
│  Apps (React SPA)   │     │  (Node.js API)           │
│  - TipTap Editor    │     │  - REST API              │
│  - Voice Input      │     │  - MCP Server            │
│  - AI Chat Panel    │     │  - Indexing Service       │
│  - SWA Auth (AAD)   │     │  - Managed Identity      │
└─────────────────────┘     └──────────┬───────────────┘
                                       │
                    ┌──────────────────┼──────────────────┐
                    │                  │                   │
            ┌───────▼───────┐  ┌───────▼───────┐  ┌──────▼────────┐
            │ Azure Cosmos  │  │ Azure AI      │  │ Azure AI      │
            │ DB            │  │ Search        │  │ Services      │
            │ - Notes       │  │ - Vector idx  │  │ - GPT-4o      │
            │ - Folders     │  │ - Hybrid srch │  │ - Embeddings  │
            │ - Sharing     │  │               │  │ - Whisper     │
            └───────────────┘  └───────────────┘  └───────────────┘
                                                          │
                                                  ┌───────▼───────┐
                                                  │ Azure AI      │
                                                  │ Foundry       │
                                                  │ - Hub         │
                                                  │ - Project     │
                                                  │ - Agent       │
                                                  └───────────────┘
```

## Tech Stack

| Layer          | Technology                                  |
|----------------|---------------------------------------------|
| Frontend       | React 19, TipTap Editor, Vite, Lucide Icons |
| Backend        | Node.js, Express, TypeScript                |
| Database       | Azure Cosmos DB (Serverless, NoSQL)          |
| Search         | Azure AI Search (Vector + Keyword)           |
| AI Models      | GPT-4o, text-embedding-3-large, Whisper      |
| AI Platform    | Azure AI Foundry (Hub + Project)             |
| Agent Protocol | MCP (Model Context Protocol) Server          |
| Auth           | Azure Static Web Apps native auth (AAD)      |
| Hosting        | Azure Static Web Apps + Azure Container Apps |
| IaC            | Bicep + Azure Developer CLI (azd)            |
| Identity       | Managed Identities (system-assigned)         |

## Project Structure

```
├── azure.yaml                    # azd project configuration
├── infra/
│   ├── main.bicep                # Main Bicep orchestration
│   ├── main.parameters.json      # Parameter file
│   ├── abbreviations.json        # Resource naming abbreviations
│   └── modules/
│       ├── ai-foundry.bicep      # AI Foundry Hub & Project
│       ├── ai-services.bicep     # Azure AI Services + model deployments
│       ├── container-apps.bicep  # Container App + role assignments
│       ├── cosmos.bicep          # Cosmos DB account, database, container
│       ├── log-analytics.bicep   # Log Analytics workspace
│       ├── search.bicep          # Azure AI Search service
│       └── static-web-app.bicep  # Static Web App
├── src/
│   ├── api/                      # Backend API
│   │   ├── Dockerfile
│   │   ├── package.json
│   │   └── src/
│   │       ├── index.ts          # Express server entry point
│   │       ├── config.ts         # Environment configuration
│   │       ├── types.ts          # Shared TypeScript types
│   │       ├── middleware/
│   │       │   └── auth.ts       # SWA authentication middleware
│   │       ├── routes/
│   │       │   ├── notes.ts      # Notes CRUD + sharing
│   │       │   ├── folders.ts    # Folders CRUD
│   │       │   ├── ai.ts         # AI endpoints (rewrite, chat, transcribe, search)
│   │       │   ├── mcp.ts        # MCP server HTTP endpoint
│   │       │   └── admin.ts      # Admin endpoints (re-indexing)
│   │       ├── services/
│   │       │   ├── cosmos.ts     # Cosmos DB data access layer
│   │       │   ├── search.ts     # Azure AI Search service
│   │       │   ├── ai.ts         # AI service (OpenAI, embeddings, whisper)
│   │       │   └── indexer.ts    # Periodic note re-indexing
│   │       └── mcp/
│   │           ├── server.ts     # MCP server definition (tools)
│   │           └── stdio.ts      # Standalone stdio MCP entry point
│   └── web/                      # Frontend SPA
│       ├── index.html
│       ├── package.json
│       ├── vite.config.ts
│       ├── staticwebapp.config.json
│       └── src/
│           ├── main.tsx
│           ├── App.tsx
│           ├── styles.css
│           ├── types.ts
│           ├── contexts/
│           │   └── AuthContext.tsx
│           ├── hooks/
│           │   ├── useNotes.ts
│           │   ├── useFolders.ts
│           │   └── useVoiceRecorder.ts
│           ├── services/
│           │   └── api.ts
│           ├── pages/
│           │   └── NotesPage.tsx
│           └── components/
│               ├── editor/
│               │   ├── NoteEditor.tsx
│               │   └── EditorToolbar.tsx
│               ├── chat/
│               │   └── ChatPanel.tsx
│               ├── voice/
│               │   └── VoiceInput.tsx
│               ├── notes/
│               │   └── NoteList.tsx
│               ├── folders/
│               │   └── FolderSidebar.tsx
│               └── shared/
│                   └── ShareDialog.tsx
└── docs/
    └── architecture-decisions.md
```

## Quick Start

### Prerequisites

- [Azure Developer CLI (azd)](https://learn.microsoft.com/azure/developer/azure-developer-cli/install-azd)
- [Node.js 20+](https://nodejs.org/)
- An Azure subscription with permissions to create resources

### Deploy

```bash
# Login to Azure
azd auth login

# Initialize the environment
azd init

# Provision infrastructure and deploy
azd up
```

### Local Development

```bash
# Backend
cd src/api
npm install
npm run dev

# Frontend (separate terminal)
cd src/web
npm install
npm run dev
```

The frontend dev server proxies `/api` requests to the backend on port 3001.

## Key Design Decisions

See [docs/architecture-decisions.md](docs/architecture-decisions.md) for detailed rationale.

## Security

- **Authentication**: Azure Static Web Apps native auth with Microsoft Entra ID (AAD). All API routes require authentication.
- **Authorization**: Users can only access their own notes or notes explicitly shared with them. The search index enforces this via userId and sharedWithUserIds filters.
- **Managed Identities**: All service-to-service communication uses system-assigned managed identities — no keys or secrets in code or configuration.
- **Data Isolation**: Cosmos DB partition key is `/userId`, ensuring data locality. Cross-partition reads only occur for explicitly shared notes via denormalized `SharedNoteRef` documents.
