const documentedPaths = [
  '/api/issues',
  '/api/issues/{id}',
  '/api/issues/{id}/transition',
  '/api/issues/{id}/archive',
  '/api/issues/{id}/unarchive',
  '/api/issues/{id}/history',
  '/api/issues/{id}/labels',
  '/api/issues/{id}/relations',
  '/api/relations/{id}',
  '/api/issues/{id}/comments',
  '/api/comments/{id}',
  '/api/comments/{id}/archive',
  '/api/workflow-states',
  '/api/labels',
  '/api/users',
  '/api/me',
  '/api/events',
  '/api/agent-tokens',
]

export const openApiDocument = {
  openapi: '3.1.0',
  info: {
    title: 'Trackline API',
    version: '1.0.0',
    description:
      'All responses use the { ok, data | error } envelope. Clients must branch on error.code, not error.message. REST and MCP do not negotiate locale; the browser maps known error codes to its selected UI language.',
  },
  paths: Object.fromEntries(
    documentedPaths.map((path) => [
      path,
      {
        description: 'See documented Trackline v1 contract.',
        servers: [{ url: '/' }],
      },
    ]),
  ),
  components: {
    schemas: {
      Error: {
        type: 'object',
        required: ['ok', 'error'],
        properties: {
          ok: { const: false },
          error: {
            type: 'object',
            properties: {
              code: {
                enum: [
                  'ISSUE_NOT_FOUND',
                  'STALE_WRITE',
                  'VALIDATION_FAILED',
                  'UNAUTHORIZED',
                  'FORBIDDEN',
                  'INTERNAL',
                ],
              },
              message: { type: 'string' },
            },
          },
        },
      },
    },
  },
}
