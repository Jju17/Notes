import { CosmosClient, Container, Database } from '@azure/cosmos';
import { DefaultAzureCredential } from '@azure/identity';
import { config } from '../config';
import { Note, Folder, SharedNoteRef, UserProfile } from '../types';

let client: CosmosClient;
let database: Database;
let container: Container;

export async function initCosmos(): Promise<void> {
  const credential = new DefaultAzureCredential();
  client = new CosmosClient({
    endpoint: config.cosmos.endpoint,
    aadCredentials: credential,
  });
  database = client.database(config.cosmos.databaseName);
  container = database.container(config.cosmos.containerName);
}

// Partition key is /userId — all user-owned items live in the same partition
// Shared notes use SharedNoteRef documents in the target user's partition

// --- Notes ---

export async function createNote(note: Note): Promise<Note> {
  const { resource } = await container.items.create(note);
  return resource as Note;
}

export async function getNote(noteId: string, userId: string): Promise<Note | null> {
  try {
    const { resource } = await container.item(noteId, userId).read<Note>();
    return resource && !resource.isDeleted ? resource : null;
  } catch (e: any) {
    if (e.code === 404) return null;
    throw e;
  }
}

export async function updateNote(note: Note): Promise<Note> {
  note.updatedAt = new Date().toISOString();
  const { resource } = await container.item(note.id, note.userId).replace(note);
  return resource as Note;
}

export async function deleteNote(noteId: string, userId: string): Promise<void> {
  const note = await getNote(noteId, userId);
  if (note) {
    note.isDeleted = true;
    note.updatedAt = new Date().toISOString();
    await container.item(noteId, userId).replace(note);
  }
}

export async function listNotes(userId: string, folderId?: string): Promise<Note[]> {
  let query = 'SELECT * FROM c WHERE c.userId = @userId AND c.type = "note" AND c.isDeleted = false';
  const parameters: any[] = [{ name: '@userId', value: userId }];

  if (folderId) {
    query += ' AND c.folderId = @folderId';
    parameters.push({ name: '@folderId', value: folderId });
  }

  query += ' ORDER BY c.updatedAt DESC';

  const { resources } = await container.items
    .query<Note>({ query, parameters })
    .fetchAll();
  return resources;
}

// --- Folders ---

export async function createFolder(folder: Folder): Promise<Folder> {
  const { resource } = await container.items.create(folder);
  return resource as Folder;
}

export async function getFolder(folderId: string, userId: string): Promise<Folder | null> {
  try {
    const { resource } = await container.item(folderId, userId).read<Folder>();
    return resource && !resource.isDeleted ? resource : null;
  } catch (e: any) {
    if (e.code === 404) return null;
    throw e;
  }
}

export async function updateFolder(folder: Folder): Promise<Folder> {
  folder.updatedAt = new Date().toISOString();
  const { resource } = await container.item(folder.id, folder.userId).replace(folder);
  return resource as Folder;
}

export async function deleteFolder(folderId: string, userId: string): Promise<void> {
  const folder = await getFolder(folderId, userId);
  if (folder) {
    folder.isDeleted = true;
    folder.updatedAt = new Date().toISOString();
    await container.item(folderId, userId).replace(folder);
  }
}

export async function listFolders(userId: string): Promise<Folder[]> {
  const { resources } = await container.items
    .query<Folder>({
      query: 'SELECT * FROM c WHERE c.userId = @userId AND c.type = "folder" AND c.isDeleted = false ORDER BY c.name',
      parameters: [{ name: '@userId', value: userId }],
    })
    .fetchAll();
  return resources;
}

// --- Sharing ---

export async function createSharedRef(ref: SharedNoteRef): Promise<void> {
  await container.items.upsert(ref);
}

export async function removeSharedRef(noteId: string, targetUserId: string): Promise<void> {
  const refId = `shared-${noteId}-${targetUserId}`;
  try {
    await container.item(refId, targetUserId).delete();
  } catch (e: any) {
    if (e.code !== 404) throw e;
  }
}

export async function getSharedNotesForUser(userId: string): Promise<SharedNoteRef[]> {
  const { resources } = await container.items
    .query<SharedNoteRef>({
      query: 'SELECT * FROM c WHERE c.userId = @userId AND c.type = "shared-ref"',
      parameters: [{ name: '@userId', value: userId }],
    })
    .fetchAll();
  return resources;
}

// Fetch the actual shared note (cross-partition read by owner's userId)
export async function getSharedNote(noteId: string, ownerId: string): Promise<Note | null> {
  return getNote(noteId, ownerId);
}

// Check if a user has access to a note (either owner or shared)
export async function userHasAccess(noteId: string, userId: string, ownerId?: string): Promise<{ hasAccess: boolean; permission: 'owner' | 'read' | 'write' }> {
  // Check ownership
  if (ownerId === userId || !ownerId) {
    const note = await getNote(noteId, userId);
    if (note) return { hasAccess: true, permission: 'owner' };
  }

  // Check shared access
  const refId = `shared-${noteId}-${userId}`;
  try {
    const { resource } = await container.item(refId, userId).read<SharedNoteRef>();
    if (resource) return { hasAccess: true, permission: resource.permission };
  } catch (e: any) {
    if (e.code !== 404) throw e;
  }

  return { hasAccess: false, permission: 'read' };
}

// --- User Profiles ---

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  await container.items.upsert(profile);
}

export async function getUserByEmail(email: string): Promise<UserProfile | null> {
  const { resources } = await container.items
    .query<UserProfile>({
      query: 'SELECT * FROM c WHERE c.type = "user" AND c.email = @email',
      parameters: [{ name: '@email', value: email }],
    })
    .fetchAll();
  return resources[0] || null;
}

// --- For indexing: get all notes that changed since a timestamp ---

export async function getNotesModifiedSince(since: string): Promise<Note[]> {
  const { resources } = await container.items
    .query<Note>({
      query: 'SELECT * FROM c WHERE c.type = "note" AND c.updatedAt >= @since AND c.isDeleted = false',
      parameters: [{ name: '@since', value: since }],
    })
    .fetchAll();
  return resources;
}

export async function getAllNotes(): Promise<Note[]> {
  const { resources } = await container.items
    .query<Note>({
      query: 'SELECT * FROM c WHERE c.type = "note" AND c.isDeleted = false',
    })
    .fetchAll();
  return resources;
}
