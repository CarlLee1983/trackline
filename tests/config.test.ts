import { describe, expect, it } from 'vitest'
import { getConfig } from '../src/lib/config.js'
describe('startup config', () => {
  const env = {
    DATABASE_URL: 'postgres://user:pass@localhost:5432/db',
    NODE_ENV: 'production',
    GOOGLE_WORKSPACE_DOMAIN: 'example.com',
    PUBLIC_URL: 'https://trackline.example.com',
    AUTH_SECRET: 'a-very-long-secret-that-is-at-least-32',
    ISSUE_PREFIX: 'TL',
    PORT: '3000',
  }
  it('rejects an absent Workspace domain before production startup', () => {
    const { GOOGLE_WORKSPACE_DOMAIN, ...missing } = env
    expect(() => getConfig(missing)).toThrow()
  })
  it('rejects an absent public URL before production startup', () => {
    const { PUBLIC_URL, ...missing } = env
    expect(() => getConfig(missing)).toThrow()
  })
  it('requires HTTPS for the production public URL', () =>
    expect(() =>
      getConfig({ ...env, PUBLIC_URL: 'http://trackline.test' }),
    ).toThrow())
  it('allows no-OAuth local development only with an explicit developer email', () =>
    expect(
      getConfig({
        ...env,
        NODE_ENV: 'development',
        DEV_AUTH_EMAIL: 'dev@example.test',
        GOOGLE_WORKSPACE_DOMAIN: undefined,
      }).DEV_AUTH_EMAIL,
    ).toBe('dev@example.test'))
  it('rejects a development-login setting in production', () =>
    expect(() =>
      getConfig({ ...env, DEV_AUTH_EMAIL: 'dev@example.test' }),
    ).toThrow())
  it('accepts a valid explicit configuration', () =>
    expect(getConfig(env).ISSUE_PREFIX).toBe('TL'))
})
