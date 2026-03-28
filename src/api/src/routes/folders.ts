import { Router, Request, Response } from 'express';
import { v4 as uuid } from 'uuid';
import { getUser } from '../middleware/auth';
import { createFolder, getFolder, updateFolder, deleteFolder, listFolders } from '../services/cosmos';
import { Folder } from '../types';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const folders = await listFolders(user.userId);
    res.json(folders);
  } catch (error) {
    console.error('Error listing folders:', error);
    res.status(500).json({ error: 'Failed to list folders' });
  }
});

router.post('/', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { name, parentFolderId } = req.body;

    const folder: Folder = {
      id: uuid(),
      type: 'folder',
      userId: user.userId,
      name: name || 'New Folder',
      parentFolderId: parentFolderId || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isDeleted: false,
    };

    const created = await createFolder(folder);
    res.status(201).json(created);
  } catch (error) {
    console.error('Error creating folder:', error);
    res.status(500).json({ error: 'Failed to create folder' });
  }
});

router.put('/:id', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const folder = await getFolder(req.params.id, user.userId);
    if (!folder) {
      res.status(404).json({ error: 'Folder not found' });
      return;
    }

    if (req.body.name !== undefined) folder.name = req.body.name;
    if (req.body.parentFolderId !== undefined) folder.parentFolderId = req.body.parentFolderId;

    const updated = await updateFolder(folder);
    res.json(updated);
  } catch (error) {
    console.error('Error updating folder:', error);
    res.status(500).json({ error: 'Failed to update folder' });
  }
});

router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    await deleteFolder(req.params.id, user.userId);
    res.status(204).send();
  } catch (error) {
    console.error('Error deleting folder:', error);
    res.status(500).json({ error: 'Failed to delete folder' });
  }
});

export default router;
