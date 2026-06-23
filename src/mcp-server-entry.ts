/**
 * MCP Server Entry Point
 * 
 * Run with: npx tsx src/mcp-server-entry.ts
 * This starts the MCP stdio server which Claude/Deepseek can connect to.
 */

import { McpTestServer } from "./mcp/mcp-server.js";

const server = new McpTestServer();

// Handle graceful shutdown
process.on("SIGINT", async () => {
  await server.stop();
  process.exit(0);
});
process.on("SIGTERM", async () => {
  await server.stop();
  process.exit(0);
});

server.start().catch((err) => {
  console.error("Failed to start MCP server:", err);
  process.exit(1);
});
