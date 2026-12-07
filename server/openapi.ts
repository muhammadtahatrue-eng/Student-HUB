export function buildConnectorOpenApiSpec(baseUrl: string) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return {
    openapi: '3.1.0',
    info: {
      title: 'Xeusar Academic Study Archive Connector API',
      version: '1.0.0',
      description:
        'Read-only retrieval API for searching and reading public peer-shared academic lecture notes, past papers, lab manuals, and study guides on Xeusar.'
    },
    servers: [
      {
        url: cleanBase,
        description: 'Xeusar Connector Server'
      }
    ],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'x-api-key',
          description: 'Read-only Xeusar Connector API key (xeusar_live_...)'
        }
      },
      schemas: {
        SearchResultItem: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            subject: { type: 'string' },
            course_code: { type: 'string' },
            degree_program: { type: 'string' },
            document_type: { type: 'string' },
            snippet: { type: 'string' },
            source_url: { type: 'string' },
            created_at: { type: 'string', format: 'date-time' },
            rank: { type: 'number' }
          }
        },
        FullNoteRecord: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            title: { type: 'string' },
            subject: { type: 'string' },
            course_code: { type: 'string' },
            degree_program: { type: 'string' },
            document_type: { type: 'string' },
            extracted_text: { type: 'string' },
            file_url: { type: 'string' },
            visibility: { type: 'string', enum: ['public'] },
            author_name: { type: 'string' },
            author_university: { type: 'string' },
            professor: { type: 'string' },
            academic_year: { type: 'string' },
            semester: { type: 'string' },
            page_count: { type: 'integer' },
            tags: { type: 'array', items: { type: 'string' } },
            created_at: { type: 'string', format: 'date-time' }
          }
        }
      }
    },
    security: [{ ApiKeyAuth: [] }],
    paths: {
      '/api/connector/notes/search': {
        get: {
          operationId: 'searchAcademicNotes',
          summary: 'Search public academic study notes by full-text query and filters',
          parameters: [
            {
              name: 'q',
              in: 'query',
              required: false,
              schema: { type: 'string' },
              description: 'Full-text search query (keywords, topic, formulas, or title).'
            },
            {
              name: 'subject',
              in: 'query',
              required: false,
              schema: { type: 'string' },
              description: 'Subject or discipline filter (e.g., Computer Science, Mathematics).'
            },
            {
              name: 'course_code',
              in: 'query',
              required: false,
              schema: { type: 'string' },
              description: 'Course code filter (e.g., CS-201).'
            },
            {
              name: 'document_type',
              in: 'query',
              required: false,
              schema: {
                type: 'string',
                enum: ['Lecture Notes', 'Past Paper', 'Lab Manual', 'Summary', 'Cheat Sheet']
              },
              description: 'Academic document type filter.'
            },
            {
              name: 'limit',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 1, maximum: 10, default: 5 },
              description: 'Maximum results to return (1-10).'
            }
          ],
          responses: {
            '200': {
              description: 'Matching public study notes ranked by relevance',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      query: { type: 'string' },
                      total: { type: 'integer' },
                      results: {
                        type: 'array',
                        items: { $ref: '#/components/schemas/SearchResultItem' }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
      '/api/connector/notes/{id}': {
        get: {
          operationId: 'readAcademicNote',
          summary: 'Fetch full extracted text and metadata for a public study note',
          parameters: [
            {
              name: 'id',
              in: 'path',
              required: true,
              schema: { type: 'string' },
              description: 'Study note ID returned from searchAcademicNotes.'
            }
          ],
          responses: {
            '200': {
              description: 'Full public note metadata and sanitized extracted text',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      note: { $ref: '#/components/schemas/FullNoteRecord' }
                    }
                  }
                }
              }
            },
            '404': {
              description: 'Public note not found'
            }
          }
        }
      }
    }
  };
}
