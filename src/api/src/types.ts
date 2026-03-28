export interface Note {
  id: string;
  type: 'note';
  userId: string;
  folderId: string;
  title: string;
  content: string; // TipTap JSON content
  plainText: string; // Plain text extracted for indexing
  sharedWith: SharedAccess[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  isDeleted: boolean;
}

export interface SharedAccess {
  userId: string;
  email: string;
  permission: 'read' | 'write';
  sharedAt: string;
}

export interface Folder {
  id: string;
  type: 'folder';
  userId: string;
  name: string;
  parentFolderId: string | null;
  createdAt: string;
  updatedAt: string;
  isDeleted: boolean;
}

// Denormalized record so shared users can efficiently query notes shared with them
export interface SharedNoteRef {
  id: string; // `shared-${noteId}-${targetUserId}`
  type: 'shared-ref';
  userId: string; // The user the note is shared WITH (partition key target)
  noteId: string;
  noteOwnerId: string;
  permission: 'read' | 'write';
  sharedAt: string;
}

export interface UserProfile {
  id: string;
  type: 'user';
  userId: string;
  email: string;
  displayName: string;
  createdAt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface AuthUser {
  userId: string;
  email: string;
  displayName: string;
}

export interface SearchResult {
  noteId: string;
  title: string;
  snippet: string;
  score: number;
  folderId: string;
  userId: string;
}
