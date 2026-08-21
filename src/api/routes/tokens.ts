import { and, eq } from 'drizzle-orm'
import { z } from '@hono/zod-openapi'
import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import { agentTokens } from '../../db/schema.js'
import { AppError } from '../../lib/errors.js'
import { actorFor, ok, type AppDependencies, type AppRouter } from '../http.js'

const tokenInput = z.object({
  name: z.string().min(1).max(80),
  scopes: z
    .array(z.enum(['issues:read', 'issues:write', 'comments:write']))
    .min(1),
  expiresAt: z.string().datetime().optional(),
})

async function humanActor(request: Request, dependencies: AppDependencies) {
  const actor = await actorFor(request, dependencies)
  if (actor.kind !== 'user')
    throw new AppError('FORBIDDEN', 'Agent 無法管理 token', 403)
  return actor
}

export function registerTokenRoutes(
  app: AppRouter,
  dependencies: AppDependencies,
) {
  const { db } = dependencies

  app.get('/api/agent-tokens', async (context) => {
    const actor = await humanActor(context.req.raw, dependencies)
    const tokens = await db
      .select({
        id: agentTokens.id,
        name: agentTokens.name,
        tokenPrefix: agentTokens.tokenPrefix,
        scopes: agentTokens.scopes,
        expiresAt: agentTokens.expiresAt,
        lastUsedAt: agentTokens.lastUsedAt,
        revokedAt: agentTokens.revokedAt,
        createdAt: agentTokens.createdAt,
      })
      .from(agentTokens)
      .where(eq(agentTokens.userId, actor.userId))
    return context.json(ok(tokens))
  })

  app.post('/api/agent-tokens', async (context) => {
    const actor = await humanActor(context.req.raw, dependencies)
    const input = tokenInput.parse(await context.req.json())
    const token = `tl_${randomBytes(24).toString('base64url')}`
    const [created] = await db
      .insert(agentTokens)
      .values({
        userId: actor.userId,
        name: input.name,
        tokenPrefix: token.slice(0, 15),
        tokenHash: await bcrypt.hash(token, 12),
        scopes: input.scopes,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
      })
      .returning({
        id: agentTokens.id,
        name: agentTokens.name,
        tokenPrefix: agentTokens.tokenPrefix,
        scopes: agentTokens.scopes,
        expiresAt: agentTokens.expiresAt,
      })
    return context.json(ok({ ...created, token }), 201)
  })

  app.post('/api/agent-tokens/:id/revoke', async (context) => {
    const actor = await humanActor(context.req.raw, dependencies)
    const [revoked] = await db
      .update(agentTokens)
      .set({ revokedAt: new Date() })
      .where(
        and(
          eq(agentTokens.id, context.req.param('id')),
          eq(agentTokens.userId, actor.userId),
        ),
      )
      .returning()
    if (!revoked) throw new AppError('VALIDATION_FAILED', '找不到 token', 404)
    return context.json(ok({}))
  })
}
