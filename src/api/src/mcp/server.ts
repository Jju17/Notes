import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { z } from 'zod';
import {
  getNote, listNotes, listFolders, getSharedNotesForUser,
  getSharedNote, getAllNotes,
} from '../services/cosmos';
import { searchNotes } from '../services/search';

export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: 'ai-notes-mcp',
    version: '1.0.0',
  });

  // Tool: Search notes using AI Search (hybrid text + vector)
  server.tool(
    'search_notes',
    'Search through user notes using semantic and keyword search. Returns relevant note snippets.',
    {
      query: z.string().describe('The search query'),
      userId: z.string().describe('The user ID to search notes for'),
      useVector: z.boolean().optional().describe('Use vector/semantic search (default: true)'),
      top: z.number().optional().describe('Number of results to return (default: 10)'),
    },
    async ({ query, userId, useVector, top }) => {
      const results = await searchNotes(query, userId, {
        useVector: useVector ?? true,
        top: top ?? 10,
      });
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(results, null, 2),
          },
        ],
      };
    },
  );

  // Tool: Get a specific note by ID
  server.tool(
    'get_note',
    'Retrieve the full content of a specific note by its ID.',
    {
      noteId: z.string().describe('The note ID'),
      userId: z.string().describe('The owner user ID of the note'),
    },
    async ({ noteId, userId }) => {
      const note = await getNote(noteId, userId);
      if (!note) {
        return {
          content: [{ type: 'text' as const, text: 'Note not found.' }],
        };
      }
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(
              {
                id: note.id,
                title: note.title,
                content: note.plainText,
                folderId: note.folderId,
                tags: note.tags,
                createdAt: note.createdAt,
                updatedAt: note.updatedAt,
                sharedWith: note.sharedWith.map(s => s.email),
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  // Tool: List all notes for a user
  server.tool(
    'list_notes',
    'List all notes for a user, optionally filtered by folder.',
    {
      userId: z.string().describe('The user ID'),
      folderId: z.string().optional().describe('Optional folder ID to filter by'),
    },
    async ({ userId, folderId }) => {
      const notes = await listNotes(userId, folderId);
      const summary = notes.map(n => ({
        id: n.id,
        title: n.title,
        folderId: n.folderId,
        updatedAt: n.updatedAt,
        tags: n.tags,
      }));
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(summary, null, 2) }],
      };
    },
  );

  // Tool: List folders for a user
  server.tool(
    'list_folders',
    'List all folders for a user.',
    {
      userId: z.string().describe('The user ID'),
    },
    async ({ userId }) => {
      const folders = await listFolders(userId);
      const summary = folders.map(f => ({
        id: f.id,
        name: f.name,
        parentFolderId: f.parentFolderId,
      }));
      return {
        content: [{ type: 'text' as const, text: JSON.stringify(summary, null, 2) }],
      };
    },
  );

  // Tool: List notes shared with a user
  server.tool(
    'list_shared_notes',
    'List all notes that have been shared with a specific user.',
    {
      userId: z.string().describe('The user ID to find shared notes for'),
    },
    async ({ userId }) => {
      const refs = await getSharedNotesForUser(userId);
      const notes = await Promise.all(
        refs.map(async ref => {
          const note = await getSharedNote(ref.noteId, ref.noteOwnerId);
          if (!note) return null;
          return {
            id: note.id,
            title: note.title,
            ownerId: note.userId,
            folderId: note.folderId,
            permission: ref.permission,
            snippet: note.plainText.substring(0, 200),
          };
        })
      );
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(notes.filter(Boolean), null, 2),
          },
        ],
      };
    },
  );

  return server;
}

// Standalone MCP server entry point (for stdio transport)
export async function startStdioServer(): Promise<void> {
  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

// For SSE transport (used by the API server for web-based agent connections)
export { SSEServerTransport };
