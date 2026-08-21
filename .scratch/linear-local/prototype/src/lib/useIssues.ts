import { useCallback, useRef, useState } from 'react'
import type { Issue, Priority } from '../data/seed'
import { seedIssues, workflowStates } from '../data/seed'
import { stamp } from './domain'

/** 刻意的假延遲，用來觀察「先變、後確認」的手感 */
export const FAKE_LATENCY_MS = 150
const SETTLE_MS = 420

export type FieldKind = 'state' | 'assignee' | 'priority' | 'labels' | 'create'

type Marks = Record<string, true>

const markKey = (issueId: string, kind: FieldKind) => `${issueId}:${kind}`

export type IssuePatch = Partial<
  Pick<Issue, 'stateId' | 'assigneeId' | 'priority' | 'labelIds'>
>

export const useIssues = () => {
  const [issues, setIssues] = useState<Issue[]>(seedIssues)
  // pending：本地已改、尚未「確認」；settled：剛確認，用來閃一下
  const [pending, setPending] = useState<Marks>({})
  const [settled, setSettled] = useState<Marks>({})
  const nextNumber = useRef(seedIssues.length + 1)

  const confirm = useCallback((keys: string[]) => {
    window.setTimeout(() => {
      setPending((prev) => {
        const next = { ...prev }
        for (const k of keys) delete next[k]
        return next
      })
      setSettled((prev) => {
        const next = { ...prev }
        for (const k of keys) next[k] = true
        return next
      })
      window.setTimeout(() => {
        setSettled((prev) => {
          const next = { ...prev }
          for (const k of keys) delete next[k]
          return next
        })
      }, SETTLE_MS)
    }, FAKE_LATENCY_MS)
  }, [])

  const patchIssues = useCallback(
    (ids: string[], patch: IssuePatch, kind: FieldKind) => {
      if (ids.length === 0) return
      const now = stamp()
      setIssues((prev) =>
        prev.map((issue) =>
          ids.includes(issue.id)
            ? { ...issue, ...patch, updatedAt: now }
            : issue,
        ),
      )
      const keys = ids.map((id) => markKey(id, kind))
      setPending((prev) => {
        const next = { ...prev }
        for (const k of keys) next[k] = true
        return next
      })
      confirm(keys)
    },
    [confirm],
  )

  const toggleLabel = useCallback(
    (ids: string[], labelId: string) => {
      // 以第一張票的狀態決定整批是加還是移除，避免批次操作變成各自反轉
      let add = true
      setIssues((prev) => {
        const first = prev.find((i) => i.id === ids[0])
        add = !first?.labelIds.includes(labelId)
        const now = stamp()
        return prev.map((issue) => {
          if (!ids.includes(issue.id)) return issue
          const has = issue.labelIds.includes(labelId)
          if (add === has) return issue
          return {
            ...issue,
            labelIds: add
              ? [...issue.labelIds, labelId]
              : issue.labelIds.filter((l) => l !== labelId),
            updatedAt: now,
          }
        })
      })
      const keys = ids.map((id) => markKey(id, 'labels'))
      setPending((prev) => {
        const next = { ...prev }
        for (const k of keys) next[k] = true
        return next
      })
      confirm(keys)
    },
    [confirm],
  )

  const createIssue = useCallback(
    (title: string) => {
      const now = stamp()
      const id = `new-${nextNumber.current}`
      const issue: Issue = {
        id,
        number: nextNumber.current++,
        title,
        description: '',
        priority: 0 as Priority,
        stateId: workflowStates[1].id, // Todo
        assigneeId: null,
        labelIds: [],
        createdAt: now,
        updatedAt: now,
      }
      setIssues((prev) => [issue, ...prev])
      const key = markKey(id, 'create')
      setPending((prev) => ({ ...prev, [key]: true }))
      confirm([key])
      return id
    },
    [confirm],
  )

  const isPending = useCallback(
    (issueId: string, kind: FieldKind) => markKey(issueId, kind) in pending,
    [pending],
  )
  const isSettled = useCallback(
    (issueId: string, kind: FieldKind) => markKey(issueId, kind) in settled,
    [settled],
  )

  return { issues, patchIssues, toggleLabel, createIssue, isPending, isSettled }
}
