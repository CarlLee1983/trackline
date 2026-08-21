import { asc, eq, isNull } from 'drizzle-orm'
import { z } from '@hono/zod-openapi'
import { labels, users, workflowStates } from '../../db/schema.js'
import { AppError } from '../../lib/errors.js'
import { actorFor, ok, type AppDependencies, type AppRouter } from '../http.js'

const labelInput = z.object({
  name: z.string().min(1).max(80),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
})

export function registerCatalogRoutes(
  app: AppRouter,
  dependencies: AppDependencies,
) {
  const { db, hub } = dependencies

  app.get('/api/me', async (context) => {
    const actor = await actorFor(context.req.raw, dependencies)
    const user = await db.query.users.findFirst({
      where: eq(users.id, actor.userId),
    })
    if (!user || user.deactivatedAt)
      throw new AppError('UNAUTHORIZED', '帳號已停用', 401)
    return context.json(ok(user))
  })

  app.get(
    '/api/events',
    (context) =>
      new Response(hub.stream(), {
        headers: {
          'content-type': 'text/event-stream',
          'cache-control': 'no-cache',
          connection: 'keep-alive',
        },
      }),
  )

  app.get('/api/workflow-states', async (context) => {
    await actorFor(context.req.raw, dependencies)
    return context.json(
      ok(
        await db
          .select()
          .from(workflowStates)
          .orderBy(asc(workflowStates.position)),
      ),
    )
  })

  app.get('/api/labels', async (context) => {
    await actorFor(context.req.raw, dependencies)
    return context.json(
      ok(await db.select().from(labels).orderBy(asc(labels.name))),
    )
  })

  app.post('/api/labels', async (context) => {
    await actorFor(context.req.raw, dependencies)
    const [label] = await db
      .insert(labels)
      .values(labelInput.parse(await context.req.json()))
      .returning()
    hub.publish({ entities: ['labels'] })
    return context.json(ok(label), 201)
  })

  app.patch('/api/labels/:id', async (context) => {
    await actorFor(context.req.raw, dependencies)
    const input = labelInput.partial().parse(await context.req.json())
    const [label] = await db
      .update(labels)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(labels.id, context.req.param('id')))
      .returning()
    if (!label) throw new AppError('VALIDATION_FAILED', '找不到標籤', 404)
    hub.publish({ entities: ['labels'] })
    return context.json(ok(label))
  })

  app.get('/api/users', async (context) => {
    await actorFor(context.req.raw, dependencies)
    return context.json(
      ok(
        await db
          .select()
          .from(users)
          .where(isNull(users.deactivatedAt))
          .orderBy(asc(users.name)),
      ),
    )
  })
}
