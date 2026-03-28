import { Note, Folder, ChatMessage, SearchResult, AuthUser } from '../types';

const API_BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(error.error || 'Request failed');
  }

  if (res.status === 204) return undefined as T;
  return res.json();
}

// Auth
export async function getAuthUser(): Promise<AuthUser | null> {
  try {
    const res = await fetch('/.auth/me');
    const data = await res.json();
    if (data.clientPrincipal) {
      const principal = data.clientPrincipal;
      const user: AuthUser = {
        userId: principal.userId,
        email: principal.userDetails,
        displayName: principal.claims?.find((c: any) => c.typ === 'name')?.val || principal.userDetails,
      };
      // Register/update profile
      await request('/me', { method: 'POST', body: JSON.stringify(user) });
      return user;
    }
    return null;
  } catch {
    return null;
  }
}

export function loginUrl(): string {
  return '/.auth/login/aad';
}

export function logoutUrl(): string {
  return '/.auth/logout';
}

// Notes
export const notesApi = {
  list: (folderId?: string) =>
    request<Note[]>(`/notes${folderId ? `?folderId=${folderId}` : ''}`),

  listShared: () => request<Note[]>('/notes/shared'),

  get: (id: string, ownerId?: string) =>
    request<Note>(`/notes/${id}${ownerId ? `?ownerId=${ownerId}` : ''}`),

  create: (data: Partial<Note>) =>
    request<Note>('/notes', { method: 'POST', body: JSON.stringify(data) }),

  update: (id: string, data: Partial<Note>) =>
    request<Note>(`/notes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  delete: (id: string) =>
    request<void>(`/notes/${id}`, { method: 'DELETE' }),

  share: (id: string, email: string, permission: 'read' | 'write') =>
    request<{ message: string }>(`/notes/${id}/share`, {
      method: 'POST',
      body: JSON.stringify({ email, permission }),
    }),

  unshare: (id: string, targetUserId: string) =>
    request<void>(`/notes/${id}/share/${targetUserId}`, { method: 'DELETE' }),
};

// Folders
export const foldersApi = {
  list: () => request<Folder[]>('/folders'),

  create: (name: string, parentFolderId?: string) =>
    request<Folder>('/folders', {
      method: 'POST',
      body: JSON.stringify({ name, parentFolderId }),
    }),

  update: (id: string, data: Partial<Folder>) =>
    request<Folder>(`/folders/${id}`, { method: 'PUT', body: JSON.stringify(data) }),

  delete: (id: string) =>
    request<void>(`/folders/${id}`, { method: 'DELETE' }),
};

// AI
export const aiApi = {
  rewrite: (text: string, style?: string) =>
    request<{ rewritten: string }>('/ai/rewrite', {
      method: 'POST',
      body: JSON.stringify({ text, style }),
    }),

  transcribe: async (audioBlob: Blob): Promise<{ transcript: string }> => {
    const formData = new FormData();
    formData.append('audio', audioBlob, 'recording.webm');
    const res = await fetch(`${API_BASE}/ai/transcribe`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) throw new Error('Transcription failed');
    return res.json();
  },

  chat: (messages: ChatMessage[], query?: string) =>
    request<{ response: string; referencedNotes: Array<{ noteId: string; title: string }> }>(
      '/ai/chat',
      {
        method: 'POST',
        body: JSON.stringify({ messages, query }),
      },
    ),

  search: (query: string, useVector = false) =>
    request<SearchResult[]>(`/ai/search?q=${encodeURIComponent(query)}&vector=${useVector}`),
};
