// Standalone entry point for the MCP server using stdio transport
// Used by Microsoft Foundry Agent Service to connect to the MCP server
import { initCosmos } from '../services/cosmos';
import { initSearch } from '../services/search';
import { startStdioServer } from './server';

async function main() {
  await initCosmos();
  await initSearch();
  await startStdioServer();
}

main().catch(console.error);
