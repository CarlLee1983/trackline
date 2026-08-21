import { z } from 'zod'
const optionalEnv = (schema: z.ZodString) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional())
const configSchema = z
  .object({
    DATABASE_URL: z.string().url(),
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    GOOGLE_WORKSPACE_DOMAIN: optionalEnv(z.string().min(1)),
    DEV_AUTH_EMAIL: optionalEnv(z.string().email()),
    PUBLIC_URL: optionalEnv(z.string().url()),
    AUTH_SECRET: z.string().min(32),
    ISSUE_PREFIX: z
      .string()
      .regex(/^[A-Z][A-Z0-9_]{0,9}$/)
      .default('TL'),
    PORT: z.coerce.number().int().positive().default(3000),
  })
  .superRefine((value, ctx) => {
    if (value.NODE_ENV === 'production' && !value.GOOGLE_WORKSPACE_DOMAIN)
      ctx.addIssue({
        code: 'custom',
        path: ['GOOGLE_WORKSPACE_DOMAIN'],
        message: 'production 必須設定 Google Workspace 網域',
      })
    if (
      value.NODE_ENV === 'production' &&
      (!value.PUBLIC_URL || !value.PUBLIC_URL.startsWith('https://'))
    )
      ctx.addIssue({
        code: 'custom',
        path: ['PUBLIC_URL'],
        message: 'production 必須設定公開 HTTPS URL',
      })
    if (value.DEV_AUTH_EMAIL && value.NODE_ENV !== 'development')
      ctx.addIssue({
        code: 'custom',
        path: ['DEV_AUTH_EMAIL'],
        message: 'DEV_AUTH_EMAIL 只允許 development',
      })
  })
export type Config = z.infer<typeof configSchema>
export const getConfig = (env = process.env): Config => configSchema.parse(env)
