import { Router, Request, Response } from 'express';
import { fullReindex, incrementalReindex } from '../services/indexer';

const router = Router();

// Trigger a full re-index of all notes
router.post('/reindex/full', async (_req: Request, res: Response) => {
  try {
    const result = await fullReindex();
    res.json(result);
  } catch (error) {
    console.error('Error during full re-index:', error);
    res.status(500).json({ error: 'Re-index failed' });
  }
});

// Trigger an incremental re-index
router.post('/reindex/incremental', async (_req: Request, res: Response) => {
  try {
    const result = await incrementalReindex();
    res.json(result);
  } catch (error) {
    console.error('Error during incremental re-index:', error);
    res.status(500).json({ error: 'Re-index failed' });
  }
});

export default router;
