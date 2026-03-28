import { FileText, Clock, Share2 } from 'lucide-react';
import { Note } from '../../types';

interface NoteListProps {
  notes: Note[];
  selectedNoteId: string | null;
  onSelectNote: (note: Note) => void;
}

export function NoteList({ notes, selectedNoteId, onSelectNote }: NoteListProps) {
  if (notes.length === 0) {
    return (
      <div className="note-list-empty">
        <FileText size={32} />
        <p>No notes yet</p>
      </div>
    );
  }

  return (
    <div className="note-list">
      {notes.map(note => (
        <button
          key={note.id}
          className={`note-item ${selectedNoteId === note.id ? 'active' : ''}`}
          onClick={() => onSelectNote(note)}
        >
          <div className="note-item-title">
            <FileText size={14} />
            <span>{note.title || 'Untitled'}</span>
            {note.sharedWith.length > 0 && <Share2 size={12} className="shared-icon" />}
          </div>
          <div className="note-item-meta">
            <Clock size={12} />
            <span>{new Date(note.updatedAt).toLocaleDateString()}</span>
          </div>
          {note.plainText && (
            <p className="note-item-preview">{note.plainText.substring(0, 80)}...</p>
          )}
        </button>
      ))}
    </div>
  );
}
