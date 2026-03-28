import { getAllNotes, getNotesModifiedSince } from './cosmos';
import { indexNotesBatch, removeNoteFromIndex } from './search';

let lastIndexTime: string | null = null;

// Full re-index of all notes
export async function fullReindex(): Promise<{ indexed: number }> {
  console.log('[Indexer] Starting full re-index...');
  const notes = await getAllNotes();
  await indexNotesBatch(notes);
  lastIndexTime = new Date().toISOString();
  console.log(`[Indexer] Full re-index complete. Indexed ${notes.length} notes.`);
  return { indexed: notes.length };
}

// Incremental re-index of notes modified since last index run
export async function incrementalReindex(): Promise<{ indexed: number }> {
  const since = lastIndexTime || new Date(Date.now() - 15 * 60 * 1000).toISOString();
  console.log(`[Indexer] Incremental re-index since ${since}...`);
  const notes = await getNotesModifiedSince(since);
  if (notes.length > 0) {
    await indexNotesBatch(notes);
  }
  lastIndexTime = new Date().toISOString();
  console.log(`[Indexer] Incremental re-index complete. Indexed ${notes.length} notes.`);
  return { indexed: notes.length };
}

// Start periodic re-indexing (every 5 minutes)
export function startPeriodicIndexing(intervalMs: number = 5 * 60 * 1000): NodeJS.Timeout {
  console.log(`[Indexer] Starting periodic indexing every ${intervalMs / 1000}s`);
  return setInterval(async () => {
    try {
      await incrementalReindex();
    } catch (error) {
      console.error('[Indexer] Periodic re-index failed:', error);
    }
  }, intervalMs);
}
