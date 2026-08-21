import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApp } from './api/app.js'
import { db } from './db/client.js'
import { getConfig } from './lib/config.js'
const config = getConfig()
const { app } = createApp({ db, config })
app.use('/*', serveStatic({ root: './dist/public' }))
app.get('*', serveStatic({ path: './dist/public/index.html' }))
serve({ fetch: app.fetch, port: config.PORT }, (info) =>
  console.log(`Trackline listening on http://localhost:${info.port}`),
)
