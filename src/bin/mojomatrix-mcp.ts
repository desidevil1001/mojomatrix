#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createMcpServer } from '../main/mcp/mcpServer.js';

async function runStdio() {
  const server = createMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
  process.stderr.write('[MojoMatrix-MCP] Stdio server connected and ready for agent instructions.\n');
}

runStdio().catch((err) => {
  process.stderr.write(`[MojoMatrix-MCP] Fatal error: ${err.message}\n`);
  process.exit(1);
});
