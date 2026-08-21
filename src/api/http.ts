import { OpenAPIHono, z } from '@hono/zod-openapi'
import type { ActorContext } from '../lib/actor.js'
import { AppError } from '../lib/errors.js'
import { resolveActor } from './auth.js'

export type AppDependencies = {
  db: any
  config: any
  hub: { stream(): ReadableStream; publish(event: unknown): void }
  issueService: any
}

export type AppRouter = OpenAPIHono

export const ok = <T>(data: T, meta?: { nextCursor: string | null }) => ({
  ok: true as const,
  data,
  ...(meta ? { meta } : {}),
})

export async function actorFor(
  request: Request,
  dependencies: AppDependencies,
): Promise<ActorContext> {
  return resolveActor(request, dependencies.db, dependencies.config.AUTH_SECRET)
}

export function installErrorHandling(app: AppRouter) {
  app.onError((error, context) => {
    if (error instanceof z.ZodError) {
      return context.json(
        {
          ok: false,
          error: { code: 'VALIDATION_FAILED', message: '輸入資料不符合格式' },
        },
        400,
      )
    }

    if (error instanceof AppError || (error as any).code) {
      const appError = error as any
      return context.json(
        {
          ok: false,
          error: { code: appError.code, message: appError.message },
        },
        appError.status ?? 400,
      )
    }

    console.error(error)
    return context.json(
      {
        ok: false,
        error: { code: 'INTERNAL', message: '系統暫時無法處理請求' },
      },
      500,
    )
  })
}

export function sessionCookie(session: string, nodeEnvironment: string) {
  const secure = nodeEnvironment === 'production' ? 'Secure; ' : ''
  return `trackline_session=${session}; HttpOnly; ${secure}SameSite=Lax; Path=/; Max-Age=28800`
}
