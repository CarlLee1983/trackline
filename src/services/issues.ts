import { and, desc, eq, isNull, lt, or, sql } from 'drizzle-orm'
import { z } from 'zod'
import type { ActorContext } from '../lib/actor.js'
import { requireScope } from '../lib/actor.js'
import { AppError, fail } from '../lib/errors.js'
import {
  issues,
  issueHistory,
  issueLabels,
  issueRelations,
  issueStateSpans,
  comments,
  workflowStates,
} from '../db/schema.js'

export const createIssueInput = z
  .object({
    title: z.string().trim().min(1).max(500),
    description: z.string().max(100_000).default(''),
    stateId: z.string().uuid().optional(),
    assigneeId: z.string().uuid().nullable().optional(),
    parentId: z.string().uuid().nullable().optional(),
    priority: z.number().int().min(0).max(4).default(0),
    estimate: z.number().int().min(0).nullable().optional(),
    dueDate: z.string().date().nullable().optional(),
    sortOrder: z.number().finite().default(0),
  })
  .strict()
export const patchIssueInput = createIssueInput
  .partial()
  .extend({ updatedAt: z.string().datetime(), stateId: z.never().optional() })
  .strict()
export const transitionInput = z.object({
  stateId: z.string().uuid(),
  updatedAt: z.string().datetime(),
})
export type CreateIssueInput = z.infer<typeof createIssueInput>
type Db = any
const context = (actor: ActorContext) =>
  actor.kind === 'agent'
    ? {
        kind: 'agent',
        tokenId: actor.tokenId,
        clientName: actor.clientName ?? 'unknown',
      }
    : { kind: 'user' }
const stampFor = (type: string) =>
  type === 'started'
    ? 'startedAt'
    : type === 'completed'
      ? 'completedAt'
      : type === 'canceled'
        ? 'canceledAt'
        : undefined

export class IssueService {
  constructor(
    private db: Db,
    private prefix: string,
    private publish: (event: unknown) => void = () => {},
  ) {}
  private async activeIssue(tx: Db, id: string) {
    const row = await tx.query.issues.findFirst({
      where: and(eq(issues.id, id), isNull(issues.archivedAt)),
    })
    if (!row) fail('ISSUE_NOT_FOUND', '找不到此 issue', 404)
    return row
  }
  private history(
    tx: Db,
    issueId: string,
    actor: ActorContext,
    event: any,
    fromValue?: unknown,
    toValue?: unknown,
  ) {
    return tx.insert(issueHistory).values({
      issueId,
      actorId: actor.userId,
      actorContext: context(actor),
      event,
      fromValue,
      toValue,
    })
  }
  async create(actor: ActorContext, input: CreateIssueInput) {
    requireScope(actor, 'issues:write')
    const data = createIssueInput.parse(input)
    const result = await this.db.transaction(async (tx: Db) => {
      const state = data.stateId
        ? await tx.query.workflowStates.findFirst({
            where: eq(workflowStates.id, data.stateId),
          })
        : await tx.query.workflowStates.findFirst({
            where: eq(workflowStates.type, 'unstarted'),
            orderBy: workflowStates.position,
          })
      if (!state) fail('VALIDATION_FAILED', '找不到預設 Todo 狀態')
      const [issue] = await tx
        .insert(issues)
        .values({
          ...data,
          stateId: state.id,
          creatorId: actor.userId,
          dueDate: data.dueDate ?? null,
          estimate: data.estimate ?? null,
          assigneeId: data.assigneeId ?? null,
          parentId: data.parentId ?? null,
        })
        .returning()
      await tx.insert(issueStateSpans).values({
        issueId: issue.id,
        stateId: state.id,
        startedAt: issue.createdAt,
      })
      await this.history(tx, issue.id, actor, 'created', undefined, {
        stateId: state.id,
      })
      return issue
    })
    this.publish({ entities: ['issues'], issueIds: [result.id] })
    return this.present(result)
  }
  async transitionState(
    actor: ActorContext,
    issueId: string,
    input: z.infer<typeof transitionInput>,
  ) {
    requireScope(actor, 'issues:write')
    const data = transitionInput.parse(input)
    const result = await this.db.transaction(async (tx: Db) => {
      const issue = await this.activeIssue(tx, issueId)
      if (issue.updatedAt.toISOString() !== data.updatedAt)
        fail('STALE_WRITE', '此 issue 已被其他人更新，請重新載入', 409)
      if (issue.stateId === data.stateId) return issue
      const state = await tx.query.workflowStates.findFirst({
        where: eq(workflowStates.id, data.stateId),
      })
      if (!state) fail('VALIDATION_FAILED', '找不到目標狀態')
      const now = new Date()
      await tx
        .update(issueStateSpans)
        .set({ endedAt: now })
        .where(
          and(
            eq(issueStateSpans.issueId, issue.id),
            isNull(issueStateSpans.endedAt),
          ),
        )
      await tx
        .insert(issueStateSpans)
        .values({ issueId: issue.id, stateId: state.id, startedAt: now })
      const timeKey = stampFor(state.type)
      const timestamps = timeKey && !issue[timeKey] ? { [timeKey]: now } : {}
      const [updated] = await tx
        .update(issues)
        .set({ stateId: state.id, updatedAt: now, ...timestamps })
        .where(eq(issues.id, issue.id))
        .returning()
      await this.history(
        tx,
        issue.id,
        actor,
        'state_changed',
        { stateId: issue.stateId },
        { stateId: state.id, type: state.type },
      )
      return updated
    })
    this.publish({ entities: ['issues', 'history'], issueIds: [issueId] })
    return this.present(result)
  }
  async patch(
    actor: ActorContext,
    issueId: string,
    input: z.infer<typeof patchIssueInput>,
  ) {
    requireScope(actor, 'issues:write')
    const data = patchIssueInput.parse(input)
    const result = await this.db.transaction(async (tx: Db) => {
      const issue = await this.activeIssue(tx, issueId)
      if (issue.updatedAt.toISOString() !== data.updatedAt)
        fail('STALE_WRITE', '此 issue 已被其他人更新，請重新載入', 409)
      const { updatedAt, ...changes } = data
      const [updated] = await tx
        .update(issues)
        .set({ ...changes, updatedAt: new Date() })
        .where(eq(issues.id, issueId))
        .returning()
      for (const key of Object.keys(changes)) {
        const event =
          key === 'description'
            ? 'description_updated'
            : key === 'priority'
              ? 'priority_changed'
              : key === 'assigneeId'
                ? 'assignee_changed'
                : key === 'parentId'
                  ? 'parent_changed'
                  : key === 'estimate'
                    ? 'estimate_changed'
                    : key === 'dueDate'
                      ? 'due_date_changed'
                      : null
        if (event)
          await this.history(
            tx,
            issueId,
            actor,
            event,
            { [key]: (issue as any)[key] },
            { [key]: (changes as any)[key] },
          )
      }
      return updated
    })
    this.publish({ entities: ['issues', 'history'], issueIds: [issueId] })
    return this.present(result)
  }
  async archive(actor: ActorContext, issueId: string, unarchive = false) {
    requireScope(actor, 'issues:write')
    const result = await this.db.transaction(async (tx: Db) => {
      const issue = unarchive
        ? await tx.query.issues.findFirst({ where: eq(issues.id, issueId) })
        : await this.activeIssue(tx, issueId)
      if (!issue) fail('ISSUE_NOT_FOUND', '找不到此 issue', 404)
      const [updated] = await tx
        .update(issues)
        .set({
          archivedAt: unarchive ? null : new Date(),
          updatedAt: new Date(),
        })
        .where(eq(issues.id, issueId))
        .returning()
      await this.history(
        tx,
        issueId,
        actor,
        unarchive ? 'unarchived' : 'archived',
      )
      return updated
    })
    this.publish({ entities: ['issues', 'history'], issueIds: [issueId] })
    return this.present(result)
  }
  async addLabel(actor: ActorContext, issueId: string, labelId: string) {
    requireScope(actor, 'issues:write')
    await this.db.transaction(async (tx: Db) => {
      await this.activeIssue(tx, issueId)
      await tx
        .insert(issueLabels)
        .values({ issueId, labelId })
        .onConflictDoNothing()
      await this.history(tx, issueId, actor, 'label_added', undefined, {
        labelId,
      })
    })
    this.publish({ entities: ['issues', 'history'], issueIds: [issueId] })
  }
  async removeLabel(actor: ActorContext, issueId: string, labelId: string) {
    requireScope(actor, 'issues:write')
    await this.db.transaction(async (tx: Db) => {
      await this.activeIssue(tx, issueId)
      await tx
        .delete(issueLabels)
        .where(
          and(
            eq(issueLabels.issueId, issueId),
            eq(issueLabels.labelId, labelId),
          ),
        )
      await this.history(tx, issueId, actor, 'label_removed', { labelId })
    })
    this.publish({ entities: ['issues', 'history'], issueIds: [issueId] })
  }
  async addRelation(
    actor: ActorContext,
    issueId: string,
    relatedIssueId: string,
    type: 'blocks' | 'related',
  ) {
    requireScope(actor, 'issues:write')
    if (issueId === relatedIssueId)
      fail('VALIDATION_FAILED', 'Issue 不能與自己建立關聯')
    const [relation] = await this.db.transaction(async (tx: Db) => {
      await this.activeIssue(tx, issueId)
      await this.activeIssue(tx, relatedIssueId)
      const rows = await tx
        .insert(issueRelations)
        .values({ issueId, relatedIssueId, type })
        .onConflictDoNothing()
        .returning()
      if (rows[0])
        await this.history(tx, issueId, actor, 'relation_added', undefined, {
          relatedIssueId,
          type,
        })
      return rows
    })
    this.publish({
      entities: ['issues', 'history'],
      issueIds: [issueId, relatedIssueId],
    })
    return relation
  }
  /**
   * Deletes the relation and its audit event in one transaction.
   *
   * A missing relation is a successful no-op so DELETE stays idempotent.
   */
  async removeRelation(actor: ActorContext, relationId: string) {
    requireScope(actor, 'issues:write')
    const relation = await this.db.transaction(async (tx: Db) => {
      const [removed] = await tx
        .delete(issueRelations)
        .where(eq(issueRelations.id, relationId))
        .returning()
      if (!removed) return null
      await this.history(tx, removed.issueId, actor, 'relation_removed', {
        relatedIssueId: removed.relatedIssueId,
        type: removed.type,
      })
      return removed
    })
    if (relation)
      this.publish({
        entities: ['issues', 'history'],
        issueIds: [relation.issueId, relation.relatedIssueId],
      })
  }
  /**
   * Preserves the write-scope check and publishes only after persistence, so
   * SSE consumers never observe a comment update that was not committed.
   */
  async updateComment(actor: ActorContext, commentId: string, body: string) {
    requireScope(actor, 'comments:write')
    if (!body.trim()) fail('VALIDATION_FAILED', '留言不可為空白')
    const [comment] = await this.db
      .update(comments)
      .set({ body, updatedAt: new Date() })
      .where(eq(comments.id, commentId))
      .returning()
    if (!comment) fail('VALIDATION_FAILED', '找不到留言', 404)
    this.publish({ entities: ['comments'], issueIds: [comment.issueId] })
    return comment
  }
  /**
   * Archives instead of deleting to retain the comment's audit trail.
   */
  async archiveComment(actor: ActorContext, commentId: string) {
    requireScope(actor, 'comments:write')
    const [comment] = await this.db
      .update(comments)
      .set({ archivedAt: new Date(), updatedAt: new Date() })
      .where(eq(comments.id, commentId))
      .returning()
    if (!comment) fail('VALIDATION_FAILED', '找不到留言', 404)
    this.publish({ entities: ['comments'], issueIds: [comment.issueId] })
    return comment
  }
  async addComment(actor: ActorContext, issueId: string, body: string) {
    requireScope(actor, 'comments:write')
    if (!body.trim()) fail('VALIDATION_FAILED', '留言不可為空白')
    const [comment] = await this.db.transaction(async (tx: Db) => {
      await this.activeIssue(tx, issueId)
      return tx
        .insert(comments)
        .values({
          issueId,
          authorId: actor.userId,
          actorContext: context(actor),
          body,
        })
        .returning()
    })
    this.publish({ entities: ['comments'], issueIds: [issueId] })
    return comment
  }
  present(issue: any) {
    return { ...issue, identifier: `${this.prefix}-${issue.number}` }
  }
}
