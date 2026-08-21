import { db, pool } from './client.js'
import { workflowStates } from './schema.js'
const states = [
  ['Backlog', 'backlog', '#81908a', 0],
  ['Todo', 'unstarted', '#6ca3d9', 1],
  ['In Progress', 'started', '#d7a85f', 2],
  ['Done', 'completed', '#65bc82', 3],
  ['Canceled', 'canceled', '#b47a78', 4],
] as const
for (const [name, type, color, position] of states)
  await db
    .insert(workflowStates)
    .values({ name, type, color, position })
    .onConflictDoNothing()
await pool.end()
console.log('Workflow seed applied.')
