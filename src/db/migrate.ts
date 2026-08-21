import { readFile } from 'node:fs/promises'
import { pool } from './client.js'
const sql = await readFile(
  new URL('../../drizzle/0000_initial.sql', import.meta.url),
  'utf8',
)
await pool.query(
  'create table if not exists schema_migrations (id text primary key, applied_at timestamptz not null default now())',
)
const migrationId = '0000_initial'
const applied = await pool.query(
  'select 1 from schema_migrations where id = $1',
  [migrationId],
)
if (!applied.rowCount) {
  await pool.query('begin')
  try {
    await pool.query(sql)
    await pool.query('insert into schema_migrations (id) values ($1)', [
      migrationId,
    ])
    await pool.query('commit')
    console.log('Migration applied.')
  } catch (error) {
    await pool.query('rollback')
    throw error
  }
} else console.log('Migration already applied.')
await pool.end()
