import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
const migration = readFileSync('drizzle/0000_initial.sql', 'utf8')
describe('schema contract', () => {
  it('keeps the one-open-span partial invariant and sequence numbering', () => {
    expect(migration).toMatch(/create sequence issue_number_seq/i)
    expect(migration).toMatch(
      /one_open_span_per_issue[\s\S]*where ended_at is null/i,
    )
  })
  it('stores only hashes for agent tokens and constrains scopes', () => {
    expect(migration).toMatch(/token_hash text not null/i)
    expect(migration).toMatch(/issues:read/)
  })
})
