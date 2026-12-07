#!/usr/bin/env node
/**
 * Xeusar / StudyVault Academic Notes MCP Server (stdio JSON-RPC 2.0)
 *
 * Exposes two read-only retrieval tools wired directly to the AI Connector REST API:
 *   1. search_academic_notes -> GET /api/connector/notes/search
 *   2. read_academic_note    -> GET /api/connector/notes/:id
 *
 * Required environment variables:
 *   XEUSAR_API_KEY              Connector API key sent as x-api-key header
 *   XEUSAR_CONNECTOR_BASE_URL   Base URL of the connector API (default: http://127.0.0.1:3000)
 */
import readline from 'node:readline';

const PROTOCOL_VERSION = '2024-11-05';
const SERVER_INFO = {
  name: 'xeusar-academic-notes-mcp',
  version: '1.0.0'
};

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const TOOLS: ToolDefinition[] = [
  {
    name: 'search_academic_notes',
    description:
      'Search public academic notes, lecture notes, past papers, lab manuals, and summaries using full-text search and metadata filters. Returns ranked matching notes with sanitized excerpts (<= 600 chars) wrapped in <academic_record> delimiters.',
    inputSchema: {
      type: 'object',
      properties: {
        q: {
          type: 'string',
          description: 'Keywords or phrase to search across titles, course codes, subjects, and note text.'
        },
        subject: {
          type: 'string',
          description: 'Optional academic discipline/subject filter (e.g. "Computer Science", "Engineering").'
        },
        course_code: {
          type: 'string',
          description: 'Optional course code filter (e.g. "CS-201").'
        },
        document_type: {
          type: 'string',
          enum: ['Lecture Notes', 'Past Paper', 'Lab Manual', 'Summary', 'Cheat Sheet'],
          description: 'Optional document category filter.'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 10,
          default: 5,
          description: 'Maximum number of public results to return (default 5, max 10).'
        }
      },
      additionalProperties: false
    }
  },
  {
    name: 'read_academic_note',
    description:
      'Read the full extracted text and metadata for a specific public academic note ID. Automatically paginates documents over 8,000 characters via the page parameter. Returned text is wrapped inside <academic_record> delimiters.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: {
          type: 'string',
          description: 'Unique public note ID returned by search_academic_notes.'
        },
        page: {
          type: 'integer',
          minimum: 1,
          default: 1,
          description: '1-based page chunk index when the document exceeds 8,000 characters.'
        }
      },
      additionalProperties: false
    }
  }
];

function getConnectorConfig(): { baseUrl: string; apiKey: string } {
  const baseUrl = (
    process.env.XEUSAR_CONNECTOR_BASE_URL ||
    process.env.APP_URL ||
    'http://127.0.0.1:3000'
  )
    .trim()
    .replace(/\/+$/, '');
  const apiKey = (process.env.XEUSAR_API_KEY || '').trim();
  return { baseUrl, apiKey };
}

function sendJsonRpc(payload: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

function sendResult(id: string | number | null, result: unknown): void {
  sendJsonRpc({ jsonrpc: '2.0', id, result });
}

function sendError(
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown
): void {
  sendJsonRpc({
    jsonrpc: '2.0',
    id,
    error: data === undefined ? { code, message } : { code, message, data }
  });
}

async function callConnectorEndpoint(pathWithQuery: string): Promise<{
  ok: boolean;
  status: number;
  body: unknown;
}> {
  const { baseUrl, apiKey } = getConnectorConfig();
  if (!apiKey) {
    return {
      ok: false,
      status: 401,
      body: {
        error: 'missing_api_key',
        message: 'XEUSAR_API_KEY environment variable is not set for mcp-server.ts.'
      }
    };
  }

  const targetUrl = `${baseUrl}${pathWithQuery}`;
  const response = await fetch(targetUrl, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      'x-api-key': apiKey
    }
  });

  let parsedBody: unknown;
  const rawText = await response.text();
  try {
    parsedBody = rawText ? JSON.parse(rawText) : {};
  } catch {
    parsedBody = { raw: rawText };
  }

  return {
    ok: response.ok,
    status: response.status,
    body: parsedBody
  };
}

async function executeSearchTool(args: Record<string, unknown>): Promise<{
  isError?: boolean;
  content: { type: 'text'; text: string }[];
}> {
  const params = new URLSearchParams();

  if (typeof args.q === 'string' && args.q.trim()) {
    params.set('q', args.q.trim());
  }
  if (typeof args.subject === 'string' && args.subject.trim()) {
    params.set('subject', args.subject.trim());
  }
  if (typeof args.course_code === 'string' && args.course_code.trim()) {
    params.set('course_code', args.course_code.trim());
  }
  if (typeof args.document_type === 'string' && args.document_type.trim()) {
    params.set('document_type', args.document_type.trim());
  }
  if (args.limit !== undefined) {
    const parsedLimit = Number(args.limit);
    if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 10) {
      return {
        isError: true,
        content: [{ type: 'text', text: 'Invalid parameter: limit must be an integer between 1 and 10.' }]
      };
    }
    params.set('limit', String(parsedLimit));
  }

  const queryString = params.toString();
  const path = `/api/connector/notes/search${queryString ? `?${queryString}` : ''}`;
  const res = await callConnectorEndpoint(path);

  return {
    isError: !res.ok,
    content: [{ type: 'text', text: JSON.stringify(res.body, null, 2) }]
  };
}

async function executeReadTool(args: Record<string, unknown>): Promise<{
  isError?: boolean;
  content: { type: 'text'; text: string }[];
}> {
  const id = typeof args.id === 'string' ? args.id.trim() : '';
  if (!id || !/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
    return {
      isError: true,
      content: [{ type: 'text', text: 'Invalid or missing required note id.' }]
    };
  }

  const params = new URLSearchParams();
  if (args.page !== undefined) {
    const parsedPage = Number(args.page);
    if (!Number.isInteger(parsedPage) || parsedPage < 1) {
      return {
        isError: true,
        content: [{ type: 'text', text: 'Invalid parameter: page must be a positive integer (>= 1).' }]
      };
    }
    params.set('page', String(parsedPage));
  }

  const queryString = params.toString();
  const path = `/api/connector/notes/${encodeURIComponent(id)}${queryString ? `?${queryString}` : ''}`;
  const res = await callConnectorEndpoint(path);

  return {
    isError: !res.ok,
    content: [{ type: 'text', text: JSON.stringify(res.body, null, 2) }]
  };
}

async function handleJsonRpcLine(line: string): Promise<void> {
  const trimmed = line.trim();
  if (!trimmed) return;

  let req: JsonRpcRequest;
  try {
    req = JSON.parse(trimmed) as JsonRpcRequest;
  } catch {
    sendError(null, -32700, 'Parse error: expected valid JSON-RPC 2.0 message.');
    return;
  }

  const hasId = req.id !== undefined && req.id !== null;
  const reqId = req.id ?? null;

  if (req.jsonrpc !== '2.0' || typeof req.method !== 'string') {
    if (hasId) sendError(reqId, -32600, 'Invalid Request');
    return;
  }

  try {
    switch (req.method) {
      case 'initialize': {
        const clientVersion =
          typeof req.params?.protocolVersion === 'string'
            ? req.params.protocolVersion
            : PROTOCOL_VERSION;
        sendResult(reqId, {
          protocolVersion: clientVersion || PROTOCOL_VERSION,
          capabilities: {
            tools: { listChanged: false }
          },
          serverInfo: SERVER_INFO
        });
        return;
      }

      case 'notifications/initialized': {
        // Notification — no response expected
        return;
      }

      case 'ping': {
        if (hasId) sendResult(reqId, {});
        return;
      }

      case 'tools/list': {
        if (hasId) sendResult(reqId, { tools: TOOLS });
        return;
      }

      case 'tools/call': {
        const toolName = typeof req.params?.name === 'string' ? req.params.name : '';
        const rawArgs =
          req.params?.arguments && typeof req.params.arguments === 'object'
            ? (req.params.arguments as Record<string, unknown>)
            : {};

        if (toolName === 'search_academic_notes') {
          const result = await executeSearchTool(rawArgs);
          if (hasId) sendResult(reqId, result);
          return;
        }

        if (toolName === 'read_academic_note') {
          const result = await executeReadTool(rawArgs);
          if (hasId) sendResult(reqId, result);
          return;
        }

        if (hasId) {
          sendError(reqId, -32602, `Unknown tool: ${toolName}`);
        }
        return;
      }

      default: {
        if (hasId) {
          sendError(reqId, -32601, `Method not found: ${req.method}`);
        }
      }
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    process.stderr.write(`[mcp-server] Error handling ${req.method}: ${message}\n`);
    if (hasId) {
      sendError(reqId, -32603, message);
    }
  }
}

export function startMcpServer(): void {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity
  });

  rl.on('line', line => {
    void handleJsonRpcLine(line);
  });

  rl.on('close', () => {
    process.exit(0);
  });
}

// Execute immediately when run directly as a CLI entrypoint
const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  process.argv[1].endsWith('mcp-server.ts');

if (isDirectRun) {
  startMcpServer();
}
