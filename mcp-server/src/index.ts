import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import type { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { registerInventoryTools } from './tools/inventoryTools.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const MCP_PORT = Number(process.env.PORT || process.env.MCP_PORT) || 3001;
const BACKEND_API_URL = process.env.BACKEND_API_URL || 'http://localhost:5000';
const DEFAULT_AGENT_API_KEY = process.env.AGENT_API_KEY || '';

const app = createMcpExpressApp({ host: '0.0.0.0' });
app.use(cors());

app.get('/health', (_req: Request, res: Response) => {
  res.json({
    success: true,
    service: 'agentic-ecommerce-mcp-server',
    transport: 'streamable-http',
    backendApiUrl: BACKEND_API_URL,
    hasDefaultAgentKey: Boolean(
      DEFAULT_AGENT_API_KEY && DEFAULT_AGENT_API_KEY !== 'your_generated_agent_api_key_here'
    ),
    timestamp: new Date().toISOString(),
  });
});

function resolveApiKey(req: Request): string {
  const headerKey = req.headers['x-api-key'];
  if (typeof headerKey === 'string' && headerKey.trim()) {
    return headerKey.trim();
  }
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return DEFAULT_AGENT_API_KEY;
}

app.post('/mcp', async (req: Request, res: Response) => {
  const effectiveKey = resolveApiKey(req);
  const server = new McpServer(
    {
      name: 'agentic-ecommerce-mcp',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  registerInventoryTools(server, BACKEND_API_URL, effectiveKey);

  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });

  res.on('close', () => {
    transport.close().catch(() => {});
    server.close().catch(() => {});
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error('[MCP Error]', err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal MCP server error',
        },
        id: null,
      });
    }
  }
});

app.get('/mcp', (_req: Request, res: Response) => {
  res.status(405).json({
    jsonrpc: '2.0',
    error: {
      code: -32000,
      message: 'Stateless Streamable HTTP MCP endpoint. Use POST /mcp.',
    },
    id: null,
  });
});

app.delete('/mcp', (_req: Request, res: Response) => {
  res.status(405).json({
    jsonrpc: '2.0',
    error: {
      code: -32000,
      message: 'Session deletion is not applicable in stateless mode.',
    },
    id: null,
  });
});

app.listen(MCP_PORT, '0.0.0.0', () => {
  console.log(`[MCP] Streamable HTTP server listening on port ${MCP_PORT}`);
  console.log(`[MCP] Forwarding authenticated requests to ${BACKEND_API_URL}`);
});
