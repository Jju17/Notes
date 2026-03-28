export interface Note {
  id: string;
  userId: string;
  folderId: string;
  title: string;
  content: string;
  plainText: string;
  sharedWith: SharedAccess[];
  tags: string[];
  createdAt: string;
  updatedAt: string;
  _permission?: 'owner' | 'read' | 'write';
}

export interface SharedAccess {
  userId: string;
  email: string;
  permission: 'read' | 'write';
  sharedAt: string;
}

export interface Folder {
  id: string;
  userId: string;
  name: string;
  parentFolderId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  referencedNotes?: Array<{ noteId: string; title: string }>;
}

export interface SearchResult {
  noteId: string;
  title: string;
  snippet: string;
  score: number;
  folderId: string;
  userId: string;
}

export interface AuthUser {
  userId: string;
  email: string;
  displayName: string;
}
