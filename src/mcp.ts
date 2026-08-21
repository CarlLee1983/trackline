import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

const apiUrl = process.env.TRACKLINE_API_URL
const token = process.env.TRACKLINE_MCP_TOKEN
if (!apiUrl || !token)
  throw new Error('TRACKLINE_API_URL 與 TRACKLINE_MCP_TOKEN 必須設定')
async function call(path: string, init?: RequestInit) {
  const response = await fetch(new URL(path, apiUrl), {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      'x-trackline-client': 'Codex',
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
  })
  const body = await response.json()
  if (!response.ok || !body.ok)
    throw new Error(JSON.stringify(body.error ?? body))
  return body.data
}
const text = (data: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }],
})
const server = new McpServer({ name: 'trackline-mcp', version: '1.0.0' })
server.registerTool(
  'search_issues',
  {
    description: '搜尋及列出 issue。',
    inputSchema: {
      q: z.string().optional(),
      stateId: z.string().uuid().optional(),
      limit: z.number().int().min(1).max(100).optional(),
    },
  },
  async (a) =>
    text(
      await call(
        `/api/issues?${new URLSearchParams(Object.entries({ q: a.q, state_id: a.stateId, limit: a.limit?.toString() }).filter(([, v]) => v !== undefined) as [string, string][])}`,
      ),
    ),
)
server.registerTool(
  'get_issue',
  { description: '讀取單一 issue。', inputSchema: { id: z.string().uuid() } },
  async (a) => text(await call(`/api/issues/${a.id}`)),
)
server.registerTool(
  'get_workflow',
  { description: '讀取 workflow states 與 labels。', inputSchema: {} },
  async () =>
    text({
      states: await call('/api/workflow-states'),
      labels: await call('/api/labels'),
    }),
)
server.registerTool(
  'create_issue',
  {
    description: '建立 issue。',
    inputSchema: {
      title: z.string().min(1).max(500),
      description: z.string().optional(),
      stateId: z.string().uuid().optional(),
      priority: z.number().int().min(0).max(4).optional(),
      assigneeId: z.string().uuid().nullable().optional(),
      dueDate: z.string().date().nullable().optional(),
    },
  },
  async (a) =>
    text(
      await call('/api/issues', {
        method: 'POST',
        body: JSON.stringify({ ...a, stateId: a.stateId, dueDate: a.dueDate }),
      }),
    ),
)
server.registerTool(
  'update_issue',
  {
    description: '更新 issue 可寫欄位，必須提供 updatedAt。',
    inputSchema: {
      id: z.string().uuid(),
      updatedAt: z.string().datetime(),
      title: z.string().min(1).max(500).optional(),
      description: z.string().optional(),
      priority: z.number().int().min(0).max(4).optional(),
      assigneeId: z.string().uuid().nullable().optional(),
      dueDate: z.string().date().nullable().optional(),
      parentId: z.string().uuid().nullable().optional(),
      sortOrder: z.number().optional(),
    },
  },
  async ({ id, ...body }) =>
    text(
      await call(`/api/issues/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    ),
)
server.registerTool(
  'transition_issue',
  {
    description: '轉換 issue 狀態，必須提供 updatedAt；不接受衍生時間戳。',
    inputSchema: {
      id: z.string().uuid(),
      stateId: z.string().uuid(),
      updatedAt: z.string().datetime(),
    },
  },
  async ({ id, ...body }) =>
    text(
      await call(`/api/issues/${id}/transition`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    ),
)
server.registerTool(
  'add_comment',
  {
    description: '新增留言。',
    inputSchema: { issueId: z.string().uuid(), body: z.string().min(1) },
  },
  async ({ issueId, body }) =>
    text(
      await call(`/api/issues/${issueId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      }),
    ),
)
for (const [name, suffix] of [
  ['archive_issue', 'archive'],
  ['unarchive_issue', 'unarchive'],
] as const)
  server.registerTool(
    name,
    {
      description: `${suffix === 'archive' ? '封存' : '取消封存'} issue；此操作具破壞性，confirm 必須為 true。`,
      inputSchema: { id: z.string().uuid(), confirm: z.literal(true) },
      annotations: { destructiveHint: true },
    },
    async ({ id }) =>
      text(await call(`/api/issues/${id}/${suffix}`, { method: 'POST' })),
  )
server.registerResource(
  'workflow',
  'trackline://workflow',
  { description: 'Workflow state 與 label 快照', mimeType: 'application/json' },
  async () => ({
    contents: [
      {
        uri: 'trackline://workflow',
        mimeType: 'application/json',
        text: JSON.stringify({
          states: await call('/api/workflow-states'),
          labels: await call('/api/labels'),
        }),
      },
    ],
  }),
)
await server.connect(new StdioServerTransport())
