import readline from 'node:readline';

const BASE_URL = (process.env.XEUSAR_CONNECTOR_BASE_URL || 'http://127.0.0.1:3000')
  .trim()
  .replace(/\/+$/, '');
const API_KEY = (process.env.XEUSAR_API_KEY || '').trim();

const TOOLS = [
  {
    name: 'search_academic_notes',
    description:
      'Search public peer-shared academic lecture notes, past papers, lab manuals, and study guides on Xeusar.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search query (optional).' },
        subject: { type: 'string', description: 'Subject filter (optional).' },
        course_code: { type: 'string', description: 'Course code filter (optional).' },
        document_type: { type: 'string', description: 'Document type filter (optional).' },
        limit: { type: 'integer', minimum: 1, maximum: 10, default: 5 }
      }
    }
  },
  {
    name: 'read_academic_note',
    description: 'Read full extracted text and metadata for a public note by note_id.',
    inputSchema: {
      type: 'object',
      required: ['note_id'],
      properties: {
        note_id: { type: 'string', description: 'Study note ID.' }
      }
    }
  }
];

function writeMessage(payload: unknown) {
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

async function handleRequest(msg: any) {
  const id = msg?.id ?? null;
  const method = String(msg?.method || '');

  if (method.startsWith('notifications/') && msg?.id === undefined) {
    return;
  }

  if (method === 'initialize') {
    writeMessage({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: msg?.params?.protocolVersion || '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'xeusar-academic-notes', version: '1.0.0' }
      }
    });
    return;
  }

  if (method === 'ping') {
    writeMessage({ jsonrpc: '2.0', id, result: {} });
    return;
  }

  if (method === 'tools/list') {
    writeMessage({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    return;
  }

  if (method === 'tools/call') {
    const toolName = String(msg?.params?.name || '');
    const args = (msg?.params?.arguments || {}) as Record<string, unknown>;

    if (!API_KEY) {
      writeMessage({
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: 'XEUSAR_API_KEY environment variable is required.' }]
        }
      });
      return;
    }

    try {
      if (toolName === 'search_academic_notes') {
        const params = new URLSearchParams();
        if (typeof args.query === 'string' && args.query.trim()) params.set('q', args.query.trim());
        if (typeof args.subject === 'string' && args.subject.trim())
          params.set('subject', args.subject.trim());
        if (typeof args.course_code === 'string' && args.course_code.trim())
          params.set('course_code', args.course_code.trim());
        if (typeof args.document_type === 'string' && args.document_type.trim())
          params.set('document_type', args.document_type.trim());
        if (typeof args.limit === 'number') params.set('limit', String(args.limit));

        const resp = await fetch(`${BASE_URL}/api/connector/notes/search?${params.toString()}`, {
          headers: { 'x-api-key': API_KEY }
        });
        const data = await resp.json();
        writeMessage({
          jsonrpc: '2.0',
          id,
          result: {
            isError: !resp.ok,
            content: [{ type: 'text', text: JSON.stringify(data, null, 2) }]
          }
        });
        return;
      }

      if (toolName === 'read_academic_note') {
        const noteId = encodeURIComponent(String(args.note_id || '').trim());
        const resp = await fetch(`${BASE_URL}/api/connector/notes/${noteId}`, {
          headers: { 'x-api-key': API_KEY }
        });
        const data = await resp.json();
        writeMessage({
          jsonrpc: '2.0',
          id,
          result: {
            isError: !resp.ok,
            content: [{ type: 'text', text: JSON.stringify(data, null, 2) }]
          }
        });
        return;
      }

      writeMessage({
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Unknown tool '${toolName}'.` }
      });
    } catch (err: any) {
      writeMessage({
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: err?.message || 'Connector request failed.' }]
        }
      });
    }
    return;
  }

  if (id !== null) {
    writeMessage({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Unsupported method '${method}'.` }
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const parsed = JSON.parse(trimmed);
    void handleRequest(parsed);
  } catch {
    // Ignore malformed stdin lines
  }
});
