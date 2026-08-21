import { SignJWT, jwtVerify } from 'jose'
import { AppError } from '../../lib/errors.js'
import {
  createSession,
  googleJwks,
  upsertDevelopmentUser,
  upsertGoogleUser,
} from '../auth.js'
import {
  ok,
  sessionCookie,
  type AppDependencies,
  type AppRouter,
} from '../http.js'

const googleCallbackUrl = (publicUrl: string | undefined, requestUrl: string) =>
  new URL(
    '/api/auth/google/callback',
    publicUrl ?? new URL(requestUrl).origin,
  ).toString()

export function registerAuthRoutes(
  app: AppRouter,
  { db, config }: AppDependencies,
) {
  app.get('/api/auth/google', async (context) => {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      throw new AppError('INTERNAL', 'Google OAuth 尚未設定', 500)
    }

    const state = await new SignJWT({ nonce: crypto.randomUUID() })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('10m')
      .sign(new TextEncoder().encode(config.AUTH_SECRET))
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    url.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID)
    url.searchParams.set(
      'redirect_uri',
      googleCallbackUrl(config.PUBLIC_URL, context.req.url),
    )
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', 'openid email profile')
    url.searchParams.set('hd', config.GOOGLE_WORKSPACE_DOMAIN)
    url.searchParams.set('state', state)
    context.header(
      'Set-Cookie',
      `trackline_oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`,
    )
    return context.redirect(url.toString())
  })

  app.get('/api/auth/google/callback', async (context) => {
    const state = context.req.query('state')
    const savedState = context.req
      .header('cookie')
      ?.match(/(?:^|; )trackline_oauth_state=([^;]+)/)?.[1]
    if (!state || state !== savedState)
      throw new AppError('UNAUTHORIZED', '登入驗證失敗', 401)
    await jwtVerify(state, new TextEncoder().encode(config.AUTH_SECRET))

    const code = context.req.query('code')
    if (!code) throw new AppError('UNAUTHORIZED', 'Google 未回傳授權碼', 401)
    const response = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        redirect_uri: googleCallbackUrl(config.PUBLIC_URL, context.req.url),
        grant_type: 'authorization_code',
      }),
    })
    const token = (await response.json()) as any
    if (!response.ok) throw new AppError('UNAUTHORIZED', 'Google 登入失敗', 401)

    const verified = await jwtVerify(token.id_token, googleJwks, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: process.env.GOOGLE_CLIENT_ID,
    })
    const claims = verified.payload as any
    if (
      !config.GOOGLE_WORKSPACE_DOMAIN ||
      !claims.email_verified ||
      claims.hd !== config.GOOGLE_WORKSPACE_DOMAIN
    ) {
      throw new AppError('FORBIDDEN', '僅限指定 Workspace 網域登入', 403)
    }

    const user = await upsertGoogleUser(
      db,
      claims,
      config.GOOGLE_WORKSPACE_DOMAIN,
    )
    context.header(
      'Set-Cookie',
      sessionCookie(
        await createSession(user.id, config.AUTH_SECRET),
        config.NODE_ENV,
      ),
    )
    return context.redirect('/')
  })

  app.post('/api/auth/development', async (context) => {
    if (config.NODE_ENV !== 'development' || !config.DEV_AUTH_EMAIL) {
      throw new AppError('FORBIDDEN', '本機開發登入未啟用', 403)
    }

    const user = await upsertDevelopmentUser(db, config.DEV_AUTH_EMAIL)
    context.header(
      'Set-Cookie',
      sessionCookie(
        await createSession(user.id, config.AUTH_SECRET),
        config.NODE_ENV,
      ),
    )
    return context.json(ok({ email: user.email }))
  })
}
