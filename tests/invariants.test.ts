import { describe, expect, it } from 'vitest';
import { createIssueInput, patchIssueInput, transitionInput } from '../src/services/issues.js';
describe('issue write boundary schemas', () => {
  it('refuses derived timestamps and state mutation on PATCH', () => expect(() => patchIssueInput.parse({ updatedAt: '2026-01-01T00:00:00.000Z', startedAt: '2026-01-01T00:00:00.000Z' })).toThrow());
  it('requires an optimistic-lock timestamp for a transition', () => expect(() => transitionInput.parse({ stateId: crypto.randomUUID() })).toThrow());
  it('enforces title and priority bounds at the creation boundary', () => { expect(() => createIssueInput.parse({ title: '', priority: 9 })).toThrow(); expect(createIssueInput.parse({ title: '可驗收' }).priority).toBe(0); });
});
