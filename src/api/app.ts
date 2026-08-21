import { OpenAPIHono } from '@hono/zod-openapi'
import { IssueService } from '../services/issues.js'
import { EventHub } from './events.js'
import { installErrorHandling, ok, type AppDependencies } from './http.js'
import { openApiDocument } from './openapi.js'
import { registerAuthRoutes } from './routes/auth.js'
import { registerCatalogRoutes } from './routes/catalog.js'
import { registerIssueRoutes } from './routes/issues.js'
import { registerTokenRoutes } from './routes/tokens.js'

export function createApp({
  db,
  config,
}: Pick<AppDependencies, 'db' | 'config'>) {
  const app = new OpenAPIHono()
  const hub = new EventHub()
  const issueService = new IssueService(db, config.ISSUE_PREFIX, (event) =>
    hub.publish(event as any),
  )
  const dependencies: AppDependencies = { db, config, hub, issueService }

  installErrorHandling(app)

  app.get('/health', (context) => context.json(ok({ status: 'ok' })))
  app.get('/openapi.json', (context) => context.json(openApiDocument))

  registerAuthRoutes(app, dependencies)
  registerCatalogRoutes(app, dependencies)
  registerTokenRoutes(app, dependencies)
  registerIssueRoutes(app, dependencies)

  return { app, service: issueService, hub }
}
