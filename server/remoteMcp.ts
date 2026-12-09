import type { Response } from 'express';
import type { AuthenticatedRequest } from './connectorAuth.ts';
import { getPublicAcademicNoteById, searchPublicAcademicNotes } from './noteRetrieval.ts';
import { isValidNoteId } from './sanitization.ts';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

const SUPPORTED_PROTOCOL_VERSION = '2025-03-26';

const MCP_TOOLS = [
  {
    name: 'search_academic_notes',
    description:
      'Search public peer-shared academic lecture notes, past papers, lab manuals, cheat sheets, and summaries on Xeusar using full-text search and optional subject, course_code, or document_type filters.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search keywords, topic, course name, or formula (optional).'
        },
        subject: {
          type: 'string',
          description: 'Optional discipline/subject filter (e.g. "Computer Science", "Mathematics").'
        },
        course_code: {
          type: 'string',
          description: 'Optional course code filter (e.g. "CS-201").'
        },
        document_type: {
          type: 'string',
          enum: ['Lecture Notes', 'Past Paper', 'Lab Manual', 'Summary', 'Cheat Sheet'],
          description: 'Optional academic document type filter.'
        },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 10,
          default: 5,
          description: 'Number of results to return (1-10).'
        }
      }
    }
  },
  {
    name: 'read_academic_note',
    description:
      'Retrieve the full extracted text and metadata for a specific public study note ID returned by search_academic_notes.',
    inputSchema: {
      type: 'object',
      required: ['note_id'],
      properties: {
        note_id: {
          type: 'string',
          description: 'Unique study note identifier from search_academic_notes.'
        }
      }
    }
  }
];

function sendJsonRpcResult(res: Response, id: string | number | null, result: unknown) {
  res.status(200).json({
    jsonrpc: '2.0',
    id,
    result
  });
}

function sendJsonRpcError(
  res: Response,
  id: string | number | null,
  code: number,
  message: string,
  data?: unknown
) {
  res.status(200).json({
    jsonrpc: '2.0',
    id,
    error: {
      code,
      message,
      ...(data !== undefined ? { data } : {})
    }
  });
}

export async function handleRemoteMcpPost(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  const body = req.body as JsonRpcRequest | undefined;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    sendJsonRpcError(res, null, -32600, 'Invalid JSON-RPC 2.0 request payload.');
    return;
  }

  const hasId = body.id !== undefined && body.id !== null;
  const id = body.id ?? null;
  const method = typeof body.method === 'string' ? body.method : '';

  if (!method) {
    sendJsonRpcError(res, id, -32600, 'Missing JSON-RPC method.');
    return;
  }

  // MCP Notifications without an id get HTTP 202 Accepted
  if (method.startsWith('notifications/') && !hasId) {
    res.status(202).end();
    return;
  }

  if (method === 'initialize') {
    const requestedVersion =
      typeof body.params?.protocolVersion === 'string'
        ? body.params.protocolVersion
        : SUPPORTED_PROTOCOL_VERSION;

    sendJsonRpcResult(res, id, {
      protocolVersion: requestedVersion || SUPPORTED_PROTOCOL_VERSION,
      capabilities: {
        tools: { listChanged: false },
        resources: { listChanged: false },
        prompts: { listChanged: false }
      },
      serverInfo: {
        name: 'xeusar-academic-notes',
        version: '1.0.0'
      },
      instructions:
        'Use search_academic_notes to find relevant public lecture notes, past papers, or study guides, then call read_academic_note with a note_id to inspect the full text.'
    });
    return;
  }

  if (method === 'ping') {
    sendJsonRpcResult(res, id, {});
    return;
  }

  if (method === 'tools/list') {
    sendJsonRpcResult(res, id, { tools: MCP_TOOLS });
    return;
  }

  if (method === 'resources/list') {
    sendJsonRpcResult(res, id, { resources: [] });
    return;
  }

  if (method === 'prompts/list') {
    sendJsonRpcResult(res, id, { prompts: [] });
    return;
  }

  if (method === 'tools/call') {
    const toolName = typeof body.params?.name === 'string' ? body.params.name : '';
    const args =
      body.params?.arguments && typeof body.params.arguments === 'object'
        ? (body.params.arguments as Record<string, unknown>)
        : {};

    if (toolName === 'search_academic_notes') {
      try {
        const searchRes = await searchPublicAcademicNotes({
          query: typeof args.query === 'string' ? args.query : '',
          subject: typeof args.subject === 'string' ? args.subject : undefined,
          courseCode: typeof args.course_code === 'string' ? args.course_code : undefined,
          documentType: typeof args.document_type === 'string' ? args.document_type : undefined,
          limit: typeof args.limit === 'number' ? args.limit : 5
        });

        sendJsonRpcResult(res, id, {
          content: [
            {
              type: 'text',
              text: JSON.stringify(searchRes, null, 2)
            }
          ],
          structuredContent: searchRes
        });
      } catch (err: any) {
        sendJsonRpcResult(res, id, {
          isError: true,
          content: [
            {
              type: 'text',
              text: err?.message || 'Failed to search academic notes.'
            }
          ]
        });
      }
      return;
    }

    if (toolName === 'read_academic_note') {
      const noteId = typeof args.note_id === 'string' ? args.note_id.trim() : '';
      if (!isValidNoteId(noteId)) {
        sendJsonRpcResult(res, id, {
          isError: true,
          content: [{ type: 'text', text: 'Invalid or missing note_id parameter.' }]
        });
        return;
      }

      try {
        const note = await getPublicAcademicNoteById(noteId);
        if (!note) {
          sendJsonRpcResult(res, id, {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Public note '${noteId}' was not found or is restricted.`
              }
            ]
          });
          return;
        }

        sendJsonRpcResult(res, id, {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ note }, null, 2)
            }
          ],
          structuredContent: { note }
        });
      } catch (err: any) {
        sendJsonRpcResult(res, id, {
          isError: true,
          content: [
            {
              type: 'text',
              text: err?.message || 'Failed to read academic note.'
            }
          ]
        });
      }
      return;
    }

    sendJsonRpcError(res, id, -32601, `Unknown MCP tool '${toolName}'.`);
    return;
  }

  sendJsonRpcError(res, id, -32601, `Unsupported MCP method '${method}'.`);
}

export function handleRemoteMcpGet(req: AuthenticatedRequest, res: Response): void {
  const accept = String(req.headers.accept || '').toLowerCase();
  if (accept.includes('text/event-stream')) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`: connected xeusar-mcp\n\n`);
    const timer = setInterval(() => {
      if (!res.writableEnded) {
        res.write(`: ping\n\n`);
      }
    }, 20_000);
    req.on('close', () => {
      clearInterval(timer);
    });
    return;
  }

  res.status(200).json({
    server: 'xeusar-academic-notes',
    transport: 'streamable-http',
    protocolVersion: SUPPORTED_PROTOCOL_VERSION,
    status: 'ready'
  });
}

export { buildWellKnownRouter as createWellKnownOAuthRouter } from './connectorRouter.ts';

