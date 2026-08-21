import { SignJWT, jwtVerify, createRemoteJWKSet } from 'jose'
import { eq, and, isNull, gt } from 'drizzle-orm'
import bcrypt from 'bcryptjs'
import { agentTokens, users } from '../db/schema.js'
import type { ActorContext, Scope } from '../lib/actor.js'
import { AppError } from '../lib/errors.js'

const encoder = new TextEncoder()
export async function createSession(userId: string, secret: string) {
  return new SignJWT({ sub: userId, kind: 'user' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(encoder.encode(secret))
}
export async function readSession(
  token: string,
  secret: string,
): Promise<ActorContext> {
  const { payload } = await jwtVerify(token, encoder.encode(secret))
  if (typeof payload.sub !== 'string') throw new Error('invalid')
  return {
    userId: payload.sub,
    kind: 'user',
    scopes: ['issues:read', 'issues:write', 'comments:write'],
  }
}
export async function resolveActor(
  request: Request,
  db: any,
  secret: string,
): Promise<ActorContext> {
  const auth = request.headers.get('authorization')
  if (auth?.startsWith('Bearer tl_')) {
    const token = auth.slice(7)
    const prefix = token.slice(0, 15)
    const found = await db.query.agentTokens.findFirst({
      where: and(
        eq(agentTokens.tokenPrefix, prefix),
        isNull(agentTokens.revokedAt),
      ),
    })
    if (
      !found ||
      (found.expiresAt && found.expiresAt <= new Date()) ||
      !(await bcrypt.compare(token, found.tokenHash))
    )
      throw new AppError('UNAUTHORIZED', 'Agent token 無效或已過期', 401)
    await db
      .update(agentTokens)
      .set({ lastUsedAt: new Date() })
      .where(eq(agentTokens.id, found.id))
    return {
      userId: found.userId,
      kind: 'agent',
      tokenId: found.id,
      scopes: found.scopes as Scope[],
      clientName: request.headers.get('x-trackline-client') ?? 'MCP',
    }
  }
  const cookie = request.headers
    .get('cookie')
    ?.match(/(?:^|; )trackline_session=([^;]+)/)?.[1]
  if (!cookie) throw new AppError('UNAUTHORIZED', '請先登入', 401)
  return readSession(cookie, secret)
}
export async function upsertGoogleUser(
  db: any,
  claims: { sub: string; email: string; name?: string; picture?: string },
  domain: string,
) {
  if (!claims.email.endsWith(`@${domain}`))
    throw new AppError('FORBIDDEN', '僅限指定 Workspace 網域登入', 403)
  const current = await db.query.users.findFirst({
    where: eq(users.googleSub, claims.sub),
  })
  if (current) return current
  const [created] = await db
    .insert(users)
    .values({
      googleSub: claims.sub,
      email: claims.email,
      name: claims.name ?? claims.email,
      avatarUrl: claims.picture,
    })
    .returning()
  return created
}
export async function upsertDevelopmentUser(db: any, email: string) {
  const googleSub = `development:${email}`
  const current = await db.query.users.findFirst({
    where: eq(users.googleSub, googleSub),
  })
  if (current) return current
  const [created] = await db
    .insert(users)
    .values({ googleSub, email, name: email.split('@')[0] })
    .returning()
  return created
}
export const googleJwks = createRemoteJWKSet(
  new URL('https://www.googleapis.com/oauth2/v3/certs'),
)
