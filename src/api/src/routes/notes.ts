import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { getUser } from '../middleware/auth';
import {
  createNote, getNote, updateNote, deleteNote, listNotes,
  createSharedRef, removeSharedRef, getSharedNotesForUser,
  getSharedNote, userHasAccess, getUserByEmail,
} from '../services/cosmos';
import { indexNote, removeNoteFromIndex } from '../services/search';
import { Note, SharedAccess, SharedNoteRef } from '../types';

const router = Router();

// List notes (own notes in a folder, or all)
router.get('/', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const folderId = req.query.folderId as string | undefined;
    const notes = await listNotes(user.userId, folderId);
    res.json(notes);
  } catch (error) {
    console.error('Error listing notes:', error);
    res.status(500).json({ error: 'Failed to list notes' });
  }
});

// List notes shared with the current user
router.get('/shared', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const refs = await getSharedNotesForUser(user.userId);
    const notes = await Promise.all(
      refs.map(ref => getSharedNote(ref.noteId, ref.noteOwnerId))
    );
    res.json(notes.filter(Boolean));
  } catch (error) {
    console.error('Error listing shared notes:', error);
    res.status(500).json({ error: 'Failed to list shared notes' });
  }
});

// Get a single note
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const noteId = req.params.id;
    const ownerId = req.query.ownerId as string | undefined;

    // Check access
    const access = await userHasAccess(noteId, user.userId, ownerId);
    if (!access.hasAccess) {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const note = await getNote(noteId, ownerId || user.userId);
    if (!note) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }
    res.json({ ...note, _permission: access.permission });
  } catch (error) {
    console.error('Error getting note:', error);
    res.status(500).json({ error: 'Failed to get note' });
  }
});

// Create a note
router.post('/', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { title, content, plainText, folderId, tags } = req.body;

    const note: Note = {
      id: uuid(),
      type: 'note',
      userId: user.userId,
      folderId: folderId || 'root',
      title: title || 'Untitled',
      content: content || '',
      plainText: plainText || '',
      sharedWith: [],
      tags: tags || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isDeleted: false,
    };

    const created = await createNote(note);

    // Index async — don't block the response
    indexNote(created).catch(err => console.error('Index error:', err));

    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating note:', error);
    res.status(500).json({ error: 'Failed to create note' });
  }
});

// Update a note
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const noteId = req.params.id;
    const ownerId = req.body.ownerId || user.userId;

    const access = await userHasAccess(noteId, user.userId, ownerId);
    if (!access.hasAccess || access.permission === 'read') {
      res.status(403).json({ error: 'Access denied' });
      return;
    }

    const note = await getNote(noteId, ownerId);
    if (!note) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    const { title, content, plainText, folderId, tags } = req.body;
    if (title !== undefined) note.title = title;
    if (content !== undefined) note.content = content;
    if (plainText !== undefined) note.plainText = plainText;
    if (folderId !== undefined) note.folderId = folderId;
    if (tags !== undefined) note.tags = tags;

    const updated = await updateNote(note);

    indexNote(updated).catch(err => console.error('Index error:', err));

    res.json(updated);
  } catch (error) {
    console.error('Error updating note:', error);
    res.status(500).json({ error: 'Failed to update note' });
  }
});

// Delete a note
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    await deleteNote(req.params.id, user.userId);
    removeNoteFromIndex(req.params.id).catch(err => console.error('Deindex error:', err));
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting note:', error);
    res.status(500).json({ error: 'Failed to delete note' });
  }
});

// Share a note
router.post('/:id/share', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const noteId = req.params.id;
    const { email, permission } = req.body;

    // Only owner can share
    const note = await getNote(noteId, user.userId);
    if (!note) {
      res.status(404).json({ error: 'Note not found or not owned by you' });
      return;
    }

    // Look up target user
    const targetUser = await getUserByEmail(email);
    if (!targetUser) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // Add to note's sharedWith list
    const existingIdx = note.sharedWith.findIndex(s => s.userId === targetUser.userId);
    const sharedAccess: SharedAccess = {
      userId: targetUser.userId,
      email: targetUser.email,
      permission: permission || 'read',
      sharedAt: new Date().toISOString(),
    };

    if (existingIdx >= 0) {
      note.sharedWith[existingIdx] = sharedAccess;
    } else {
      note.sharedWith.push(sharedAccess);
    }
    await updateNote(note);

    // Create shared ref in the target user's partition
    const ref: SharedNoteRef = {
      id: `shared-${noteId}-${targetUser.userId}`,
      type: 'shared-ref',
      userId: targetUser.userId,
      noteId,
      noteOwnerId: user.userId,
      permission: permission || 'read',
      sharedAt: new Date().toISOString(),
    };
    await createSharedRef(ref);

    // Re-index so the note shows up in the target user's searches
    indexNote(note).catch(err => console.error('Index error:', err));

    res.json({ message: 'Note shared successfully' });
  } catch (error) {
    console.error('Error sharing note:', error);
    res.status(500).json({ error: 'Failed to share note' });
  }
});

// Unshare a note
router.delete('/:id/share/:targetUserId', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { id: noteId, targetUserId } = req.params;

    const note = await getNote(noteId, user.userId);
    if (!note) {
      res.status(404).json({ error: 'Note not found' });
      return;
    }

    note.sharedWith = note.sharedWith.filter(s => s.userId !== targetUserId);
    await updateNote(note);
    await removeSharedRef(noteId, targetUserId);

    indexNote(note).catch(err => console.error('Index error:', err));

    res.status(204).send();
  } catch (error) {
    console.error('Error unsharing note:', error);
    res.status(500).json({ error: 'Failed to unshare note' });
  }
});

export default router;
