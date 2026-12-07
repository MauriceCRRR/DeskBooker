#!/usr/bin/env node
// Stdout je rezerviran za protokol MCP, zato sporocila gredo na stderr.
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { configFromEnv, createApi } from './api.js'
import { createServer } from './server.js'

try {
  const server = createServer(createApi(configFromEnv()))
  await server.connect(new StdioServerTransport())
  console.error('DeskBooker MCP streznik tece (stdio).')
} catch (error) {
  console.error('DeskBooker MCP streznik se ni zagnal: ' + error.message)
  process.exit(1)
}
