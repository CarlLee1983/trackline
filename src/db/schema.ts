import { relations, sql } from 'drizzle-orm'
import {
  bigint,
  date,
  doublePrecision,
  index,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

const times = {
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
}
export const stateType = pgEnum('state_type', [
  'backlog',
  'unstarted',
  'started',
  'completed',
  'canceled',
])
export const relationType = pgEnum('relation_type', ['blocks', 'related'])
export const historyEvent = pgEnum('history_event', [
  'created',
  'state_changed',
  'assignee_changed',
  'priority_changed',
  'label_added',
  'label_removed',
  'parent_changed',
  'relation_added',
  'relation_removed',
  'estimate_changed',
  'due_date_changed',
  'description_updated',
  'archived',
  'unarchived',
])
export const users = pgTable('users', {
  id: uuid().defaultRandom().primaryKey(),
  googleSub: text('google_sub').notNull().unique(),
  email: text().notNull().unique(),
  name: text().notNull(),
  avatarUrl: text('avatar_url'),
  deactivatedAt: timestamp('deactivated_at', { withTimezone: true }),
  ...times,
})
export const workflowStates = pgTable(
  'workflow_states',
  {
    id: uuid().defaultRandom().primaryKey(),
    name: text().notNull().unique(),
    type: stateType().notNull(),
    color: text().notNull(),
    position: doublePrecision().notNull(),
    ...times,
  },
  (t) => [index('workflow_states_type_position').on(t.type, t.position)],
)
export const labels = pgTable('labels', {
  id: uuid().defaultRandom().primaryKey(),
  name: text().notNull().unique(),
  color: text().notNull(),
  ...times,
})
export const issues = pgTable(
  'issues',
  {
    id: uuid().defaultRandom().primaryKey(),
    number: bigint({ mode: 'number' }).notNull().unique(),
    title: text().notNull(),
    description: text().notNull().default(''),
    priority: smallint().notNull().default(0),
    stateId: uuid('state_id')
      .notNull()
      .references(() => workflowStates.id),
    assigneeId: uuid('assignee_id').references(() => users.id),
    creatorId: uuid('creator_id')
      .notNull()
      .references(() => users.id),
    parentId: uuid('parent_id').references((): any => issues.id),
    subIssueSortOrder: doublePrecision('sub_issue_sort_order'),
    sortOrder: doublePrecision('sort_order').notNull(),
    estimate: smallint(),
    dueDate: date('due_date'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    canceledAt: timestamp('canceled_at', { withTimezone: true }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...times,
  },
  (t) => [
    index('issues_state_active')
      .on(t.stateId)
      .where(sql`${t.archivedAt} is null`),
    index('issues_assignee_active')
      .on(t.assigneeId)
      .where(sql`${t.archivedAt} is null`),
    index('issues_parent').on(t.parentId),
    index('issues_created').on(t.createdAt),
  ],
)
export const issueLabels = pgTable(
  'issue_labels',
  {
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    labelId: uuid('label_id')
      .notNull()
      .references(() => labels.id, { onDelete: 'cascade' }),
  },
  (t) => [
    primaryKey({ columns: [t.issueId, t.labelId] }),
    index('issue_labels_label').on(t.labelId),
  ],
)
export const issueRelations = pgTable(
  'issue_relations',
  {
    id: uuid().defaultRandom().primaryKey(),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    relatedIssueId: uuid('related_issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    type: relationType().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('issue_relation_unique').on(
      t.issueId,
      t.relatedIssueId,
      t.type,
    ),
    index('issue_relations_related').on(t.relatedIssueId, t.type),
  ],
)
export const comments = pgTable(
  'comments',
  {
    id: uuid().defaultRandom().primaryKey(),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id),
    actorContext: jsonb('actor_context').notNull().default({ kind: 'user' }),
    body: text().notNull(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    ...times,
  },
  (t) => [index('comments_issue_created').on(t.issueId, t.createdAt)],
)
export const agentTokens = pgTable(
  'agent_tokens',
  {
    id: uuid().defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id),
    name: text().notNull(),
    tokenPrefix: text('token_prefix').notNull().unique(),
    tokenHash: text('token_hash').notNull(),
    scopes: text().array().notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('agent_tokens_user_active')
      .on(t.userId)
      .where(sql`${t.revokedAt} is null`),
  ],
)
export const issueStateSpans = pgTable(
  'issue_state_spans',
  {
    id: uuid().defaultRandom().primaryKey(),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    stateId: uuid('state_id')
      .notNull()
      .references(() => workflowStates.id),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true }),
  },
  (t) => [
    index('spans_issue_started').on(t.issueId, t.startedAt),
    uniqueIndex('one_open_span_per_issue')
      .on(t.issueId)
      .where(sql`${t.endedAt} is null`),
  ],
)
export const issueHistory = pgTable(
  'issue_history',
  {
    id: uuid().defaultRandom().primaryKey(),
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    actorId: uuid('actor_id')
      .notNull()
      .references(() => users.id),
    actorContext: jsonb('actor_context').notNull().default({ kind: 'user' }),
    event: historyEvent().notNull(),
    fromValue: jsonb('from_value'),
    toValue: jsonb('to_value'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('history_issue_created').on(t.issueId, t.createdAt)],
)
export const issueSubscribers = pgTable(
  'issue_subscribers',
  {
    issueId: uuid('issue_id')
      .notNull()
      .references(() => issues.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.issueId, t.userId] })],
)
export const issueRelationsMap = relations(issues, ({ one, many }) => ({
  state: one(workflowStates, {
    fields: [issues.stateId],
    references: [workflowStates.id],
  }),
  creator: one(users, { fields: [issues.creatorId], references: [users.id] }),
  assignee: one(users, { fields: [issues.assigneeId], references: [users.id] }),
  labels: many(issueLabels),
}))
