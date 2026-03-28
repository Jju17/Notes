import { SearchClient, SearchIndexClient, AzureKeyCredential, KnownAnalyzerNames } from '@azure/search-documents';
import { DefaultAzureCredential } from '@azure/identity';
import { config } from '../config';
import { Note, SearchResult } from '../types';
import { generateEmbedding } from './ai';

let searchClient: SearchClient<any>;
let indexClient: SearchIndexClient;

export async function initSearch(): Promise<void> {
  const credential = new DefaultAzureCredential();

  searchClient = new SearchClient(
    config.search.endpoint,
    config.search.indexName,
    credential,
  );

  indexClient = new SearchIndexClient(
    config.search.endpoint,
    credential,
  );

  await ensureIndex();
}

async function ensureIndex(): Promise<void> {
  try {
    await indexClient.getIndex(config.search.indexName);
  } catch {
    // Create the index if it doesn't exist
    await indexClient.createIndex({
      name: config.search.indexName,
      fields: [
        { name: 'id', type: 'Edm.String', key: true, filterable: true },
        { name: 'noteId', type: 'Edm.String', filterable: true },
        { name: 'userId', type: 'Edm.String', filterable: true },
        { name: 'folderId', type: 'Edm.String', filterable: true },
        { name: 'title', type: 'Edm.String', searchable: true, analyzer: KnownAnalyzerNames.EnMicrosoft },
        { name: 'content', type: 'Edm.String', searchable: true, analyzer: KnownAnalyzerNames.EnMicrosoft },
        { name: 'tags', type: 'Collection(Edm.String)', filterable: true, searchable: true },
        { name: 'sharedWithUserIds', type: 'Collection(Edm.String)', filterable: true },
        { name: 'updatedAt', type: 'Edm.DateTimeOffset', sortable: true, filterable: true },
        {
          name: 'contentVector',
          type: 'Collection(Edm.Single)',
          searchable: true,
          vectorSearchDimensions: 3072,
          vectorSearchProfileName: 'vector-profile',
        },
      ],
      vectorSearch: {
        algorithms: [
          { name: 'hnsw-algo', kind: 'hnsw', parameters: { metric: 'cosine' } },
        ],
        profiles: [
          { name: 'vector-profile', algorithmConfigurationName: 'hnsw-algo' },
        ],
      },
    });
  }
}

export async function indexNote(note: Note): Promise<void> {
  const textForEmbedding = `${note.title}\n\n${note.plainText}`.slice(0, 8000);
  const embedding = await generateEmbedding(textForEmbedding);
  const sharedWithUserIds = note.sharedWith.map(s => s.userId);

  await searchClient.mergeOrUploadDocuments([
    {
      id: note.id,
      noteId: note.id,
      userId: note.userId,
      folderId: note.folderId,
      title: note.title,
      content: note.plainText,
      tags: note.tags,
      sharedWithUserIds,
      updatedAt: note.updatedAt,
      contentVector: embedding,
    },
  ]);
}

export async function indexNotesBatch(notes: Note[]): Promise<void> {
  const batchSize = 10;
  for (let i = 0; i < notes.length; i += batchSize) {
    const batch = notes.slice(i, i + batchSize);
    const docs = await Promise.all(
      batch.map(async (note) => {
        const textForEmbedding = `${note.title}\n\n${note.plainText}`.slice(0, 8000);
        const embedding = await generateEmbedding(textForEmbedding);
        const sharedWithUserIds = note.sharedWith.map(s => s.userId);
        return {
          id: note.id,
          noteId: note.id,
          userId: note.userId,
          folderId: note.folderId,
          title: note.title,
          content: note.plainText,
          tags: note.tags,
          sharedWithUserIds,
          updatedAt: note.updatedAt,
          contentVector: embedding,
        };
      })
    );
    await searchClient.mergeOrUploadDocuments(docs);
  }
}

export async function removeNoteFromIndex(noteId: string): Promise<void> {
  await searchClient.deleteDocuments([{ id: noteId }]);
}

export async function searchNotes(
  query: string,
  userId: string,
  options?: { useVector?: boolean; top?: number },
): Promise<SearchResult[]> {
  const top = options?.top || 10;
  // Filter: user must be owner OR in the sharedWithUserIds list
  const filter = `userId eq '${userId}' or sharedWithUserIds/any(s: s eq '${userId}')`;

  let searchOptions: any = {
    filter,
    top,
    select: ['noteId', 'title', 'content', 'folderId', 'userId'],
  };

  if (options?.useVector) {
    const queryVector = await generateEmbedding(query);
    searchOptions.vectorSearchOptions = {
      queries: [
        {
          kind: 'vector',
          vector: queryVector,
          fields: ['contentVector'],
          kNearestNeighborsCount: top,
        },
      ],
    };
  }

  const results: SearchResult[] = [];
  const searchResults = await searchClient.search(query, searchOptions);

  for await (const result of searchResults.results) {
    const doc = result.document as any;
    results.push({
      noteId: doc.noteId,
      title: doc.title,
      snippet: doc.content?.substring(0, 200) || '',
      score: result.score || 0,
      folderId: doc.folderId,
      userId: doc.userId,
    });
  }

  return results;
}
