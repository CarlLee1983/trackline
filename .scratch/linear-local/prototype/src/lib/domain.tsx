import {
  Circle,
  CircleCheck,
  CircleDashed,
  CircleDotDashed,
  CircleX,
  Ellipsis,
  SignalHigh,
  SignalLow,
  SignalMedium,
  TriangleAlert,
} from 'lucide-react'
import type { Issue, Priority, StateType, WorkflowState } from '../data/seed'
import { workflowStates } from '../data/seed'

export const PRIORITY_META: Record<
  Priority,
  { label: string; color: string; Icon: typeof SignalHigh }
> = {
  0: { label: 'No priority', color: 'var(--color-prio-low)', Icon: Ellipsis },
  1: { label: 'Urgent', color: 'var(--color-prio-urgent)', Icon: TriangleAlert },
  2: { label: 'High', color: 'var(--color-prio-high)', Icon: SignalHigh },
  3: { label: 'Medium', color: 'var(--color-prio-medium)', Icon: SignalMedium },
  4: { label: 'Low', color: 'var(--color-prio-low)', Icon: SignalLow },
}

export const STATE_META: Record<
  StateType,
  { color: string; Icon: typeof Circle }
> = {
  backlog: { color: 'var(--color-state-backlog)', Icon: CircleDashed },
  unstarted: { color: 'var(--color-state-unstarted)', Icon: Circle },
  started: { color: 'var(--color-state-started)', Icon: CircleDotDashed },
  completed: { color: 'var(--color-state-completed)', Icon: CircleCheck },
  canceled: { color: 'var(--color-state-canceled)', Icon: CircleX },
}

export const stateById = (id: string): WorkflowState =>
  workflowStates.find((s) => s.id === id) ?? workflowStates[0]

/**
 * 票 06 決策 7：priority 0（No priority）排最後，其餘 1→4 由重到輕。
 * 對應 SQL 的 `CASE WHEN priority = 0 THEN 5 ELSE priority END`。
 */
export const prioritySortKey = (p: Priority) => (p === 0 ? 5 : p)

export const compareIssues = (a: Issue, b: Issue) => {
  const d = prioritySortKey(a.priority) - prioritySortKey(b.priority)
  if (d !== 0) return d
  return b.updatedAt.localeCompare(a.updatedAt)
}

/** 相對時間，以資料集的「現在」為基準，避免原型放久了顯示成幾個月前 */
export const REFERENCE_NOW = new Date('2026-08-21T11:30:00+08:00').getTime()

let stampCounter = 0
/** 原型內的「現在」。單調遞增，讓連續兩次修改的先後順序穩定 */
export const stamp = () =>
  new Date(REFERENCE_NOW + stampCounter++ * 1000).toISOString()

export const relativeTime = (iso: string) => {
  const minutes = Math.round((REFERENCE_NOW - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return '剛剛'
  if (minutes < 60) return `${minutes} 分鐘前`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours} 小時前`
  const days = Math.round(hours / 24)
  if (days < 30) return `${days} 天前`
  return `${Math.round(days / 30)} 個月前`
}
