import { Router, Request, Response } from 'express';
import multer from 'multer';
import { getUser } from '../middleware/auth';
import { rewriteText, transcribeAudio, chatCompletion } from '../services/ai';
import { searchNotes } from '../services/search';
import { getNote, getSharedNotesForUser, getSharedNote } from '../services/cosmos';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

// AI Rewrite endpoint
router.post('/rewrite', async (req: Request, res: Response) => {
  try {
    const { text, style } = req.body;
    if (!text) {
      res.status(400).json({ error: 'Text is required' });
      return;
    }
    const rewritten = await rewriteText(text, style);
    res.json({ rewritten });
  } catch (error) {
    console.error('Error rewriting text:', error);
    res.status(500).json({ error: 'Failed to rewrite text' });
  }
});

// Voice transcription endpoint
router.post('/transcribe', upload.single('audio'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Audio file is required' });
      return;
    }
    const transcript = await transcribeAudio(req.file.buffer, req.file.mimetype);
    res.json({ transcript });
  } catch (error) {
    console.error('Error transcribing audio:', error);
    res.status(500).json({ error: 'Failed to transcribe audio' });
  }
});

// Chat with AI about notes
router.post('/chat', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const { messages, query } = req.body;

    if (!messages || !Array.isArray(messages)) {
      res.status(400).json({ error: 'Messages array is required' });
      return;
    }

    // Get the last user message for context retrieval
    const lastUserMessage = query || messages.filter((m: any) => m.role === 'user').pop()?.content || '';

    // Search for relevant notes using hybrid search (text + vector)
    const relevantNotes = await searchNotes(lastUserMessage, user.userId, {
      useVector: true,
      top: 5,
    });

    // Fetch full note content for context
    const noteContexts = await Promise.all(
      relevantNotes.map(async (result) => {
        const note = await getNote(result.noteId, result.userId);
        if (!note) return null;
        return `[Note: "${note.title}" in folder ${note.folderId}]\n${note.plainText}`;
      })
    );

    const notesContext = noteContexts.filter(Boolean).join('\n\n---\n\n');

    const systemPrompt = `You are an AI assistant that helps users with their notes. You have access to the user's notes and notes shared with them. When answering questions, reference specific notes when relevant.

Here are the most relevant notes for this conversation:

${notesContext || 'No relevant notes found.'}

Guidelines:
- Reference specific notes by title when answering
- If the user asks about something not in their notes, say so
- Be helpful and concise
- You can suggest organizing or improving notes`;

    const response = await chatCompletion(systemPrompt, messages);
    res.json({
      response,
      referencedNotes: relevantNotes.map(n => ({ noteId: n.noteId, title: n.title })),
    });
  } catch (error) {
    console.error('Error in AI chat:', error);
    res.status(500).json({ error: 'Failed to process chat' });
  }
});

// Search notes
router.get('/search', async (req: Request, res: Response) => {
  try {
    const user = getUser(req);
    const query = req.query.q as string;
    const useVector = req.query.vector === 'true';

    if (!query) {
      res.status(400).json({ error: 'Query parameter q is required' });
      return;
    }

    const results = await searchNotes(query, user.userId, { useVector });
    res.json(results);
  } catch (error) {
    console.error('Error searching notes:', error);
    res.status(500).json({ error: 'Failed to search notes' });
  }
});

export default router;
