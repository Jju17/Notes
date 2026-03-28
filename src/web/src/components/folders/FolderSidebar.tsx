import { useState } from 'react';
import {
  FolderPlus, Folder as FolderIcon, ChevronRight, ChevronDown,
  Trash2, Edit2, Check, X, Share2,
} from 'lucide-react';
import { Folder } from '../../types';
import { foldersApi } from '../../services/api';

interface FolderSidebarProps {
  folders: Folder[];
  selectedFolderId: string | null;
  onSelectFolder: (folderId: string | null) => void;
  onRefresh: () => void;
}

export function FolderSidebar({ folders, selectedFolderId, onSelectFolder, onRefresh }: FolderSidebarProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  const handleCreate = async () => {
    if (!newFolderName.trim()) return;
    await foldersApi.create(newFolderName.trim());
    setNewFolderName('');
    setIsCreating(false);
    onRefresh();
  };

  const handleRename = async (id: string) => {
    if (!editName.trim()) return;
    await foldersApi.update(id, { name: editName.trim() });
    setEditingId(null);
    onRefresh();
  };

  const handleDelete = async (id: string) => {
    if (confirm('Delete this folder?')) {
      await foldersApi.delete(id);
      if (selectedFolderId === id) onSelectFolder(null);
      onRefresh();
    }
  };

  // Build tree from flat list
  const rootFolders = folders.filter(f => !f.parentFolderId);

  return (
    <div className="folder-sidebar">
      <div className="sidebar-header">
        <h3>Folders</h3>
        <button className="icon-btn" onClick={() => setIsCreating(true)} title="New Folder">
          <FolderPlus size={18} />
        </button>
      </div>

      {isCreating && (
        <div className="folder-create">
          <input
            autoFocus
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            placeholder="Folder name"
          />
          <button className="icon-btn" onClick={handleCreate}><Check size={14} /></button>
          <button className="icon-btn" onClick={() => setIsCreating(false)}><X size={14} /></button>
        </div>
      )}

      <div className="folder-list">
        <button
          className={`folder-item ${selectedFolderId === null ? 'active' : ''}`}
          onClick={() => onSelectFolder(null)}
        >
          <FolderIcon size={16} />
          <span>All Notes</span>
        </button>

        <button
          className={`folder-item ${selectedFolderId === 'shared' ? 'active' : ''}`}
          onClick={() => onSelectFolder('shared')}
        >
          <Share2 size={16} />
          <span>Shared with me</span>
        </button>

        {rootFolders.map(folder => (
          <div key={folder.id} className="folder-item-wrapper">
            {editingId === folder.id ? (
              <div className="folder-edit">
                <input
                  autoFocus
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleRename(folder.id)}
                />
                <button className="icon-btn" onClick={() => handleRename(folder.id)}><Check size={14} /></button>
                <button className="icon-btn" onClick={() => setEditingId(null)}><X size={14} /></button>
              </div>
            ) : (
              <button
                className={`folder-item ${selectedFolderId === folder.id ? 'active' : ''}`}
                onClick={() => onSelectFolder(folder.id)}
              >
                <FolderIcon size={16} />
                <span>{folder.name}</span>
                <div className="folder-actions" onClick={(e) => e.stopPropagation()}>
                  <button
                    className="icon-btn small"
                    onClick={() => { setEditingId(folder.id); setEditName(folder.name); }}
                  >
                    <Edit2 size={12} />
                  </button>
                  <button className="icon-btn small" onClick={() => handleDelete(folder.id)}>
                    <Trash2 size={12} />
                  </button>
                </div>
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
