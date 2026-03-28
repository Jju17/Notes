import { useState } from 'react';
import { X, UserPlus, Trash2 } from 'lucide-react';
import { Note, SharedAccess } from '../../types';
import { notesApi } from '../../services/api';

interface ShareDialogProps {
  note: Note;
  isOpen: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

export function ShareDialog({ note, isOpen, onClose, onUpdate }: ShareDialogProps) {
  const [email, setEmail] = useState('');
  const [permission, setPermission] = useState<'read' | 'write'>('read');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleShare = async () => {
    if (!email.trim()) return;
    setLoading(true);
    setError('');
    try {
      await notesApi.share(note.id, email.trim(), permission);
      setEmail('');
      onUpdate();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUnshare = async (targetUserId: string) => {
    try {
      await notesApi.unshare(note.id, targetUserId);
      onUpdate();
    } catch (e: any) {
      setError(e.message);
    }
  };

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-header">
          <h3>Share "{note.title}"</h3>
          <button className="icon-btn" onClick={onClose}><X size={20} /></button>
        </div>

        <div className="dialog-body">
          <div className="share-form">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email address"
              onKeyDown={(e) => e.key === 'Enter' && handleShare()}
            />
            <select value={permission} onChange={(e) => setPermission(e.target.value as any)}>
              <option value="read">Can view</option>
              <option value="write">Can edit</option>
            </select>
            <button className="btn primary" onClick={handleShare} disabled={loading}>
              <UserPlus size={16} />
              Share
            </button>
          </div>

          {error && <p className="error-text">{error}</p>}

          {note.sharedWith.length > 0 && (
            <div className="shared-list">
              <h4>Shared with</h4>
              {note.sharedWith.map((access: SharedAccess) => (
                <div key={access.userId} className="shared-user">
                  <span className="shared-email">{access.email}</span>
                  <span className="shared-permission">{access.permission}</span>
                  <button className="icon-btn" onClick={() => handleUnshare(access.userId)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
