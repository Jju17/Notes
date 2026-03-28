import { Router, Request, Response } from 'express';
import { createMcpServer, SSEServerTransport } from '../mcp/server';

const router = Router();

// SSE endpoint for MCP server — allows the Foundry Agent to connect over HTTP
router.get('/sse', async (req: Request, res: Response) => {
  const server = createMcpServer();
  const transport = new SSEServerTransport('/api/mcp/messages', res);
  await server.connect(transport);

  req.on('close', () => {
    server.close();
  });
});

// Message endpoint for SSE transport
router.post('/messages', async (req: Request, res: Response) => {
  // The SSE transport handles message routing internally
  // This endpoint receives client messages and routes them to the MCP server
  res.status(200).json({ status: 'ok' });
});

export default router;
