import { and, asc, desc, eq, ilike, isNull } from 'drizzle-orm'
import { z } from '@hono/zod-openapi'
import {
  comments,
  issueHistory,
  issueLabels,
  issues,
  users,
  workflowStates,
} from '../../db/schema.js'
import { AppError } from '../../lib/errors.js'
import { actorFor, ok, type AppDependencies, type AppRouter } from '../http.js'

const issueQuery = z.object({
  state_id: z.string().uuid().optional(),
  assignee_id: z.string().uuid().optional(),
  label_id: z.string().uuid().optional(),
  priority: z.coerce.number().int().min(0).max(4).optional(),
  parent_id: z.string().uuid().optional(),
  q: z.string().max(200).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  sort: z
    .enum(['sort_order', 'created_at', 'updated_at', 'priority'])
    .default('sort_order'),
})

type IssueQuery = z.infer<typeof issueQuery>

/**
 * Endpoint-specific read model for the issue list.
 *
 * It deliberately remains in this route module: it has no domain invariants
 * or cross-endpoint reuse, while keeping the HTTP handler itself scannable.
 */
async function listIssues(db: any, issueService: any, query: IssueQuery) {
  const conditions: any[] = [isNull(issues.archivedAt)]
  if (query.state_id) conditions.push(eq(issues.stateId, query.state_id))
  if (query.assignee_id)
    conditions.push(eq(issues.assigneeId, query.assignee_id))
  if (query.priority !== undefined)
    conditions.push(eq(issues.priority, query.priority))
  if (query.parent_id) conditions.push(eq(issues.parentId, query.parent_id))
  if (query.q) conditions.push(ilike(issues.title, `%${query.q}%`))
  if (query.label_id) conditions.push(eq(issueLabels.labelId, query.label_id))

  const order =
    query.sort === 'created_at'
      ? desc(issues.createdAt)
      : query.sort === 'updated_at'
        ? desc(issues.updatedAt)
        : query.sort === 'priority'
          ? asc(issues.priority)
          : asc(issues.sortOrder)
  const rows = await db
    .select({ issue: issues, state: workflowStates, assignee: users })
    .from(issues)
    .innerJoin(workflowStates, eq(issues.stateId, workflowStates.id))
    .leftJoin(users, eq(issues.assigneeId, users.id))
    .leftJoin(issueLabels, eq(issues.id, issueLabels.issueId))
    .where(and(...conditions))
    .orderBy(order, asc(issues.id))
    .limit(query.limit + 1)
  const result = rows.slice(0, query.limit).map((row: any) => ({
    ...issueService.present(row.issue),
    state: row.state,
    assignee: row.assignee,
  }))
  const last = result.at(-1)
  return {
    result,
    nextCursor:
      rows.length > query.limit ? `${last!.sortOrder}:${last!.id}` : null,
  }
}

/**
 * Loads the detail projection required by the single-issue endpoint.
 * Missing rows map to the public issue-not-found contract here.
 */
async function findIssue(db: any, issueId: string) {
  const issue = await db.query.issues.findFirst({
    where: eq(issues.id, issueId),
    with: {
      state: true,
      assignee: true,
      creator: true,
      labels: { with: {} },
    },
  })
  if (!issue) throw new AppError('ISSUE_NOT_FOUND', '找不到此 issue', 404)
  return issue
}

/**
 * These are endpoint read projections, not domain operations, so they stay local.
 */
function listIssueHistory(db: any, issueId: string) {
  return db
    .select()
    .from(issueHistory)
    .where(eq(issueHistory.issueId, issueId))
    .orderBy(desc(issueHistory.createdAt))
}

function listIssueComments(db: any, issueId: string) {
  return db
    .select()
    .from(comments)
    .where(eq(comments.issueId, issueId))
    .orderBy(asc(comments.createdAt))
}

export function registerIssueRoutes(
  app: AppRouter,
  dependencies: AppDependencies,
) {
  const { db, issueService } = dependencies

  app.get('/api/issues', async (context) => {
    await actorFor(context.req.raw, dependencies)
    const query = issueQuery.parse(context.req.query())
    const { result, nextCursor } = await listIssues(db, issueService, query)
    return context.json(ok(result, { nextCursor }))
  })

  app.post('/api/issues', async (context) => {
    return context.json(
      ok(
        await issueService.create(
          await actorFor(context.req.raw, dependencies),
          await context.req.json(),
        ),
      ),
      201,
    )
  })

  app.get('/api/issues/:id', async (context) => {
    await actorFor(context.req.raw, dependencies)
    const issue = await findIssue(db, context.req.param('id'))
    return context.json(ok(issueService.present(issue)))
  })

  app.patch('/api/issues/:id', async (context) => {
    return context.json(
      ok(
        await issueService.patch(
          await actorFor(context.req.raw, dependencies),
          context.req.param('id'),
          await context.req.json(),
        ),
      ),
    )
  })
  app.post('/api/issues/:id/transition', async (context) => {
    return context.json(
      ok(
        await issueService.transitionState(
          await actorFor(context.req.raw, dependencies),
          context.req.param('id'),
          await context.req.json(),
        ),
      ),
    )
  })
  app.post('/api/issues/:id/archive', async (context) => {
    return context.json(
      ok(
        await issueService.archive(
          await actorFor(context.req.raw, dependencies),
          context.req.param('id'),
        ),
      ),
    )
  })
  app.post('/api/issues/:id/unarchive', async (context) => {
    return context.json(
      ok(
        await issueService.archive(
          await actorFor(context.req.raw, dependencies),
          context.req.param('id'),
          true,
        ),
      ),
    )
  })

  app.get('/api/issues/:id/history', async (context) => {
    await actorFor(context.req.raw, dependencies)
    const history = await listIssueHistory(db, context.req.param('id'))
    return context.json(ok(history))
  })
  app.post('/api/issues/:id/labels', async (context) => {
    const input = z
      .object({ labelId: z.string().uuid() })
      .parse(await context.req.json())
    await issueService.addLabel(
      await actorFor(context.req.raw, dependencies),
      context.req.param('id'),
      input.labelId,
    )
    return context.json(ok({}))
  })
  app.delete('/api/issues/:id/labels/:labelId', async (context) => {
    await issueService.removeLabel(
      await actorFor(context.req.raw, dependencies),
      context.req.param('id'),
      context.req.param('labelId'),
    )
    return context.json(ok({}))
  })
  app.post('/api/issues/:id/relations', async (context) => {
    const input = z
      .object({
        relatedIssueId: z.string().uuid(),
        type: z.enum(['blocks', 'related']),
      })
      .parse(await context.req.json())
    const relation = await issueService.addRelation(
      await actorFor(context.req.raw, dependencies),
      context.req.param('id'),
      input.relatedIssueId,
      input.type,
    )
    return context.json(ok(relation), 201)
  })
  app.delete('/api/relations/:id', async (context) => {
    await issueService.removeRelation(
      await actorFor(context.req.raw, dependencies),
      context.req.param('id'),
    )
    return context.json(ok({}))
  })

  app.get('/api/issues/:id/comments', async (context) => {
    await actorFor(context.req.raw, dependencies)
    const result = await listIssueComments(db, context.req.param('id'))
    return context.json(ok(result))
  })
  app.post('/api/issues/:id/comments', async (context) => {
    const input = z
      .object({ body: z.string().min(1) })
      .parse(await context.req.json())
    return context.json(
      ok(
        await issueService.addComment(
          await actorFor(context.req.raw, dependencies),
          context.req.param('id'),
          input.body,
        ),
      ),
      201,
    )
  })
  app.patch('/api/comments/:id', async (context) => {
    const input = z
      .object({ body: z.string().min(1) })
      .parse(await context.req.json())
    return context.json(
      ok(
        await issueService.updateComment(
          await actorFor(context.req.raw, dependencies),
          context.req.param('id'),
          input.body,
        ),
      ),
    )
  })
  app.post('/api/comments/:id/archive', async (context) => {
    return context.json(
      ok(
        await issueService.archiveComment(
          await actorFor(context.req.raw, dependencies),
          context.req.param('id'),
        ),
      ),
    )
  })
}
