# Architecture Decision Records

## ADR-1: Cosmos DB Data Model & Partition Strategy

**Decision**: Use `/userId` as the partition key with a denormalized `SharedNoteRef` document pattern for shared notes.

**Context**: Notes belong to users but can be shared. We need efficient queries for:
1. List my notes (most common)
2. List notes shared with me
3. Read a specific shared note

**Rationale**:
- `/userId` as partition key keeps all of a user's data (notes, folders) in the same partition — fast single-partition queries for the most common operations.
- For sharing, we create a `SharedNoteRef` document in the *target* user's partition. This is a lightweight reference (not a copy) that enables single-partition queries for "notes shared with me."
- The actual note content is read cross-partition only when a user opens a shared note (point read by id + partition key, which is fast in Cosmos DB).
- Alternative considered: `/noteId` as partition key — rejected because listing all notes for a user would require expensive cross-partition fan-out queries.

**Data Types in the Container**:
| Type | Partition Key | Purpose |
|------|--------------|---------|
| `note` | userId (owner) | The actual note document |
| `folder` | userId (owner) | Folder metadata |
| `shared-ref` | userId (target) | Denormalized sharing reference |
| `user` | userId | User profile for email lookups |

**Indexing Policy**: Content field excluded from Cosmos indexing (it's large JSON from TipTap). Full-text search is handled by Azure AI Search. Composite index on `(userId, type, updatedAt)` for efficient listing queries.

---

## ADR-2: Azure AI Search with Vector + Keyword Hybrid Search

**Decision**: Use Azure AI Search with both vector embeddings and keyword search for note discovery.

**Context**: Users and the AI agent need to find relevant notes across the corpus. Pure keyword search misses semantic matches; pure vector search can miss exact terms.

**Rationale**:
- **Hybrid search** combines BM25 keyword scoring with cosine similarity vector scoring for best recall.
- **text-embedding-3-large** (3072 dimensions) provides high-quality embeddings for semantic understanding.
- **HNSW algorithm** for approximate nearest neighbor search — fast and scalable.
- **Security filter**: Every search query includes a filter `userId eq '{userId}' or sharedWithUserIds/any(s: s eq '{userId}')` to enforce access control at the search layer.
- **Re-indexing**: Notes are indexed on create/update. A periodic job (every 5 minutes) catches any missed updates via incremental re-indexing.

**Index Schema**:
- `id`, `noteId`, `userId`, `folderId` — filterable metadata
- `title`, `content` — searchable text fields with Microsoft English analyzer
- `contentVector` — 3072-dimensional vector field
- `sharedWithUserIds` — filterable collection for access control
- `tags` — filterable and searchable

---

## ADR-3: TipTap Editor for Rich Text

**Decision**: Use TipTap as the rich text editor.

**Rationale**:
- Built on ProseMirror — battle-tested, extensible, headless architecture.
- First-class React support with `@tiptap/react`.
- Rich extension ecosystem: bold, italic, headings, images, task lists, highlights, text alignment, and more — all via official extensions.
- JSON-based document model — easy to store in Cosmos DB and extract plain text for indexing.
- Collaborative editing potential via Y.js integration (future enhancement).

**Extensions Used**:
- `StarterKit` (bold, italic, headings, lists, code blocks, etc.)
- `Image`, `Underline`, `Highlight`, `TextAlign`, `TaskList`, `TaskItem`, `Placeholder`

---

## ADR-4: MCP Server for AI Agent

**Decision**: Implement a Model Context Protocol (MCP) server to expose note data to the AI agent.

**Context**: The AI agent (via Microsoft Foundry) needs structured access to user notes for the chat feature. MCP provides a standardized tool-calling protocol.

**Rationale**:
- **MCP** is the emerging standard for AI tool integration, supported by Microsoft Foundry Agent Service.
- The MCP server exposes 5 tools: `search_notes`, `get_note`, `list_notes`, `list_folders`, `list_shared_notes`.
- Supports both **stdio** transport (for Foundry Agent local connection) and **SSE** transport (for HTTP-based connections from the web API).
- All tools accept a `userId` parameter — the API layer passes the authenticated user's ID to ensure the agent only accesses authorized data.

---

## ADR-5: Azure Static Web Apps Native Authentication

**Decision**: Use Azure Static Web Apps built-in authentication with Microsoft Entra ID (AAD) provider.

**Rationale**:
- Zero-code authentication — SWA handles the OAuth flow, token management, and session cookies.
- The `x-ms-client-principal` header is automatically injected into requests forwarded to the backend, containing the authenticated user's claims.
- Only the `aad` (Microsoft) provider is enabled; GitHub and Twitter routes return 404.
- Unauthenticated users are automatically redirected to the login page via `responseOverrides`.
- No client-side token management needed — the browser session cookie handles everything.

---

## ADR-6: Managed Identities for All Service-to-Service Auth

**Decision**: Use system-assigned managed identities exclusively for service-to-service authentication. No API keys or connection strings.

**Rationale**:
- **Security**: No secrets to rotate, leak, or manage. Credentials are managed by the Azure platform.
- **Simplicity**: `DefaultAzureCredential` from `@azure/identity` automatically uses the managed identity in Azure and developer credentials locally.
- **Role assignments** configured in Bicep:
  - Container App → Cosmos DB: `Cosmos DB Built-in Data Contributor`
  - Container App → AI Search: `Search Index Data Contributor` + `Search Service Contributor`
  - Container App → AI Services: `Cognitive Services User`

---

## ADR-7: Serverless Cosmos DB

**Decision**: Use Cosmos DB Serverless capacity mode.

**Rationale**:
- **Cost-effective** for variable/unpredictable workloads — pay only for consumed RUs.
- Notes apps have bursty traffic patterns (heavy during work hours, quiet at night).
- No need to estimate or manage provisioned throughput.
- Trade-off: slightly higher per-RU cost vs provisioned, but much lower total cost for most note-taking workloads.

---

## ADR-8: Node.js (TypeScript) for Backend

**Decision**: Use Node.js with TypeScript for the backend API.

**Rationale**:
- **Full-stack TypeScript**: Shared type definitions between frontend and backend.
- **MCP SDK**: The `@modelcontextprotocol/sdk` has first-class Node.js support.
- **Azure SDK**: Excellent TypeScript SDKs for Cosmos DB, AI Search, and Azure Identity.
- **Performance**: Node.js event loop is well-suited for I/O-heavy API workloads (database queries, AI API calls).
- **Container Apps**: Lightweight Node.js container has fast cold starts and low memory footprint.

---

## ADR-9: Azure AI Foundry for Agent Orchestration

**Decision**: Use Azure AI Foundry (Hub + Project) as the AI platform for agent orchestration.

**Rationale**:
- **Centralized AI management**: Foundry Hub provides a single control plane for AI resources, connections, and deployments.
- **Agent Service**: Foundry's Agent Service can connect to the MCP server to execute tools (search notes, read notes) on behalf of the user.
- **Connection management**: The Hub manages connections to AI Services and AI Search with AAD authentication.
- **Future extensibility**: Foundry supports prompt flows, evaluations, and monitoring — useful for iterating on agent quality.

---

## ADR-10: Periodic Re-indexing Strategy

**Decision**: Index notes on every create/update AND run a periodic incremental re-index every 5 minutes.

**Rationale**:
- **Inline indexing**: Provides near-real-time search freshness for the common case.
- **Periodic re-index**: Catches edge cases (failed inline indexes, race conditions, bulk imports).
- **Incremental**: Only re-indexes notes modified since the last run, minimizing embedding API costs.
- **Full re-index**: Available via admin endpoint for initial setup or recovery scenarios.
- Trade-off: The 5-minute interval balances freshness vs. embedding API cost. Adjustable via environment variable.
