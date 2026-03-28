import { useState, useCallback } from 'react';
import { Plus, Share2, MessageSquare, Mic, Search, Trash2, Wand2 } from 'lucide-react';
import { NoteEditor } from '../components/editor/NoteEditor';
import { NoteList } from '../components/notes/NoteList';
import { FolderSidebar } from '../components/folders/FolderSidebar';
import { ChatPanel } from '../components/chat/ChatPanel';
import { VoiceInput } from '../components/voice/VoiceInput';
import { ShareDialog } from '../components/shared/ShareDialog';
import { useNotes, useSharedNotes } from '../hooks/useNotes';
import { useFolders } from '../hooks/useFolders';
import { Note } from '../types';
import { notesApi, aiApi } from '../services/api';

export function NotesPage() {
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Note[] | null>(null);

  const isSharedView = selectedFolderId === 'shared';
  const { notes, refresh: refreshNotes } = useNotes(
    isSharedView ? undefined : (selectedFolderId || undefined),
  );
  const { notes: sharedNotes, refresh: refreshShared } = useSharedNotes();
  const { folders, refresh: refreshFolders } = useFolders();

  const displayedNotes = searchResults || (isSharedView ? sharedNotes : notes);

  const handleCreateNote = async () => {
    const note = await notesApi.create({
      title: 'Untitled',
      folderId: selectedFolderId && selectedFolderId !== 'shared' ? selectedFolderId : 'root',
    });
    refreshNotes();
    setSelectedNote(note);
  };

  const handleSaveNote = useCallback(
    async (content: string, plainText: string, title: string) => {
      if (!selectedNote) return;
      const updated = await notesApi.update(selectedNote.id, {
        content,
        plainText,
        title,
        ownerId: selectedNote.userId,
      } as any);
      setSelectedNote(updated);
    },
    [selectedNote],
  );

  const handleDeleteNote = async () => {
    if (!selectedNote) return;
    if (confirm('Delete this note?')) {
      await notesApi.delete(selectedNote.id);
      setSelectedNote(null);
      refreshNotes();
    }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }
    const results = await aiApi.search(searchQuery, true);
    // Convert search results to note-like objects for display
    const noteResults = await Promise.all(
      results.map(r => notesApi.get(r.noteId, r.userId)),
    );
    setSearchResults(noteResults);
  };

  const handleVoiceInsert = async (text: string) => {
    if (!selectedNote) {
      // Create a new note with the voice content
      const note = await notesApi.create({
        title: text.substring(0, 50),
        plainText: text,
        content: JSON.stringify({
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
        }),
        folderId: selectedFolderId && selectedFolderId !== 'shared' ? selectedFolderId : 'root',
      });
      refreshNotes();
      setSelectedNote(note);
    } else {
      // Append to existing note
      const currentPlain = selectedNote.plainText || '';
      const newPlainText = currentPlain + '\n\n' + text;
      const updated = await notesApi.update(selectedNote.id, {
        plainText: newPlainText,
        content: JSON.stringify({
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: newPlainText }] }],
        }),
      });
      setSelectedNote(updated);
    }
    setIsVoiceOpen(false);
  };

  const handleRewriteNote = async () => {
    if (!selectedNote?.plainText) return;
    try {
      const { rewritten } = await aiApi.rewrite(selectedNote.plainText);
      const updated = await notesApi.update(selectedNote.id, {
        plainText: rewritten,
        content: JSON.stringify({
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: rewritten }] }],
        }),
      });
      setSelectedNote(updated);
      refreshNotes();
    } catch (err) {
      console.error('Rewrite failed:', err);
    }
  };

  const isReadOnly = selectedNote?._permission === 'read';

  return (
    <div className="notes-page">
      <FolderSidebar
        folders={folders}
        selectedFolderId={selectedFolderId}
        onSelectFolder={(id) => {
          setSelectedFolderId(id);
          setSelectedNote(null);
          setSearchResults(null);
        }}
        onRefresh={refreshFolders}
      />

      <div className="notes-list-panel">
        <div className="panel-header">
          <div className="search-bar">
            <Search size={16} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search notes..."
            />
          </div>
          <button className="btn primary" onClick={handleCreateNote}>
            <Plus size={16} /> New
          </button>
        </div>
        <NoteList
          notes={displayedNotes}
          selectedNoteId={selectedNote?.id || null}
          onSelectNote={setSelectedNote}
        />
      </div>

      <div className="note-editor-panel">
        {selectedNote ? (
          <>
            <div className="editor-header">
              <h2>{selectedNote.title || 'Untitled'}</h2>
              <div className="editor-actions">
                <button className="icon-btn" onClick={() => setIsVoiceOpen(!isVoiceOpen)} title="Voice Input">
                  <Mic size={18} />
                </button>
                <button className="icon-btn" onClick={handleRewriteNote} title="AI Rewrite">
                  <Wand2 size={18} />
                </button>
                <button className="icon-btn" onClick={() => setIsShareOpen(true)} title="Share">
                  <Share2 size={18} />
                </button>
                <button className="icon-btn" onClick={() => setIsChatOpen(!isChatOpen)} title="AI Chat">
                  <MessageSquare size={18} />
                </button>
                <button className="icon-btn danger" onClick={handleDeleteNote} title="Delete">
                  <Trash2 size={18} />
                </button>
              </div>
            </div>

            {isVoiceOpen && <VoiceInput onInsert={handleVoiceInsert} />}

            <NoteEditor
              note={selectedNote}
              onSave={handleSaveNote}
              readOnly={isReadOnly}
            />

            <ShareDialog
              note={selectedNote}
              isOpen={isShareOpen}
              onClose={() => setIsShareOpen(false)}
              onUpdate={() => {
                refreshNotes();
                notesApi.get(selectedNote.id).then(setSelectedNote);
              }}
            />
          </>
        ) : (
          <div className="no-note-selected">
            <p>Select a note or create a new one</p>
          </div>
        )}
      </div>

      <ChatPanel isOpen={isChatOpen} onClose={() => setIsChatOpen(false)} />
    </div>
  );
}
