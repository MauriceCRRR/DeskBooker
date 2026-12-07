#!/usr/bin/env node
// Zagon MCP strežnika prek stdio. Na stdout sme pisati samo protokol MCP,
// zato gredo sporočila za človeka na stderr.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { configFromEnv, createApi } from './api.js'
import { createServer } from './server.js'

try {
  const server = createServer(createApi(configFromEnv()))
  await server.connect(new StdioServerTransport())
  console.error('DeskBooker MCP strežnik teče (stdio).')
} catch (error) {
  console.error('DeskBooker MCP strežnik se ni zagnal: ' + error.message)
  process.exit(1)
}
