import express from 'express';
import cors from 'cors';
import { config } from './config';
import { authMiddleware } from './middleware/auth';
import { initCosmos } from './services/cosmos';
import { initSearch } from './services/search';
import { startPeriodicIndexing } from './services/indexer';
import notesRouter from './routes/notes';
import foldersRouter from './routes/folders';
import aiRouter from './routes/ai';
import mcpRouter from './routes/mcp';
import adminRouter from './routes/admin';

const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Health check (no auth)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth middleware for all /api routes
app.use('/api', authMiddleware);

// Routes
app.use('/api/notes', notesRouter);
app.use('/api/folders', foldersRouter);
app.use('/api/ai', aiRouter);
app.use('/api/mcp', mcpRouter);
app.use('/api/admin', adminRouter);

// User profile endpoint — called on login to register/update user
app.post('/api/me', async (req, res) => {
  try {
    const { upsertUserProfile } = await import('./services/cosmos');
    const user = (req as any).user;
    await upsertUserProfile({
      id: user.userId,
      type: 'user',
      userId: user.userId,
      email: user.email,
      displayName: user.displayName,
      createdAt: new Date().toISOString(),
    });
    res.json(user);
  } catch (error) {
    console.error('Error upserting user profile:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
});

async function start() {
  console.log('Initializing services...');
  await initCosmos();
  await initSearch();

  // Start periodic re-indexing every 5 minutes
  startPeriodicIndexing(5 * 60 * 1000);

  app.listen(config.port, () => {
    console.log(`API server running on port ${config.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
