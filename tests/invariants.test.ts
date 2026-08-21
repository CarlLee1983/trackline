import { describe, expect, it } from 'vitest'
import type { ActorContext } from '../src/lib/actor.js'
import {
  createIssueInput,
  IssueService,
  patchIssueInput,
  transitionInput,
} from '../src/services/issues.js'
describe('issue write boundary schemas', () => {
  it('refuses derived timestamps and state mutation on PATCH', () =>
    expect(() =>
      patchIssueInput.parse({
        updatedAt: '2026-01-01T00:00:00.000Z',
        startedAt: '2026-01-01T00:00:00.000Z',
      }),
    ).toThrow())
  it('requires an optimistic-lock timestamp for a transition', () =>
    expect(() =>
      transitionInput.parse({ stateId: crypto.randomUUID() }),
    ).toThrow())
  it('enforces title and priority bounds at the creation boundary', () => {
    expect(() => createIssueInput.parse({ title: '', priority: 9 })).toThrow()
    expect(createIssueInput.parse({ title: '可驗收' }).priority).toBe(0)
  })
  it('enforces the issue-write scope before relation removal', async () => {
    const service = new IssueService({}, 'TL')
    await expect(
      service.removeRelation(
        {
          kind: 'agent',
          userId: crypto.randomUUID(),
          tokenId: crypto.randomUUID(),
          scopes: [],
        },
        crypto.randomUUID(),
      ),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
  it('enforces the comment-write scope before comment mutation', async () => {
    const service = new IssueService({}, 'TL')
    const actor: ActorContext = {
      kind: 'agent',
      userId: crypto.randomUUID(),
      tokenId: crypto.randomUUID(),
      scopes: [],
    }
    await expect(
      service.updateComment(actor, crypto.randomUUID(), '更新'),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(
      service.archiveComment(actor, crypto.randomUUID()),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })
})
