import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import type { Issue } from '../data/seed'
import { ISSUE_PREFIX, labels as allLabels, users } from '../data/seed'
import { PRIORITY_META, STATE_META, relativeTime, stateById } from '../lib/domain'
import type { FieldKind } from '../lib/useIssues'
import { Avatar } from './Avatar'

type Props = {
  issue: Issue
  isPending: (id: string, kind: FieldKind) => boolean
  isSettled: (id: string, kind: FieldKind) => boolean
  onClose: () => void
  onOpenPicker: (kind: Exclude<FieldKind, 'create'>) => void
}

const Row = ({
  label,
  shortcut,
  pending,
  settled,
  onClick,
  children,
}: {
  label: string
  shortcut: string
  pending: boolean
  settled: boolean
  onClick: () => void
  children: ReactNode
}) => (
  <div className="flex items-center gap-3 py-1.5">
    <span className="w-20 shrink-0 text-[12px] text-ink-3">{label}</span>
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-1 items-center gap-2 rounded px-2 py-1 text-left text-[13px] text-ink hover:bg-hover ${
        pending ? 'opacity-45' : ''
      } ${settled ? 'tl-settle' : ''}`}
    >
      {children}
    </button>
    <kbd className="rounded border border-line px-1.5 py-0.5 text-[10px] text-ink-3">
      {shortcut}
    </kbd>
  </div>
)

export const DetailPanel = ({
  issue,
  isPending,
  isSettled,
  onClose,
  onOpenPicker,
}: Props) => {
  const state = stateById(issue.stateId)
  const { Icon: StateIcon, color: stateColor } = STATE_META[state.type]
  const prio = PRIORITY_META[issue.priority]
  const assignee = users.find((u) => u.id === issue.assigneeId) ?? null

  return (
    <aside
      aria-label="Issue 詳細"
      className="flex w-[26rem] shrink-0 flex-col border-l border-line bg-surface"
    >
      <header className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <span className="text-[12px] font-medium tabular-nums text-ink-3">
          {ISSUE_PREFIX}-{issue.number}
        </span>
        <span className="ml-auto text-[11px] text-ink-3">
          更新於 {relativeTime(issue.updatedAt)}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉（Esc）"
          className="rounded p-1 text-ink-3 hover:bg-hover hover:text-ink"
        >
          <X size={14} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4">
        <h1 className="text-[15px] font-medium leading-6 text-ink">
          {issue.title}
        </h1>
        <p className="mt-3 text-[13px] leading-6 text-ink-2">
          {issue.description || '（沒有描述）'}
        </p>

        <div className="mt-6 border-t border-line-soft pt-3">
          <Row
            label="Status"
            shortcut="S"
            pending={isPending(issue.id, 'state')}
            settled={isSettled(issue.id, 'state')}
            onClick={() => onOpenPicker('state')}
          >
            <StateIcon size={15} color={stateColor} />
            {state.name}
          </Row>
          <Row
            label="Assignee"
            shortcut="A"
            pending={isPending(issue.id, 'assignee')}
            settled={isSettled(issue.id, 'assignee')}
            onClick={() => onOpenPicker('assignee')}
          >
            <Avatar user={assignee} size={18} />
            {assignee?.name ?? '未指派'}
          </Row>
          <Row
            label="Priority"
            shortcut="P"
            pending={isPending(issue.id, 'priority')}
            settled={isSettled(issue.id, 'priority')}
            onClick={() => onOpenPicker('priority')}
          >
            <prio.Icon size={15} color={prio.color} />
            {prio.label}
          </Row>
          <Row
            label="Labels"
            shortcut="L"
            pending={isPending(issue.id, 'labels')}
            settled={isSettled(issue.id, 'labels')}
            onClick={() => onOpenPicker('labels')}
          >
            {issue.labelIds.length === 0 && (
              <span className="text-ink-3">沒有標籤</span>
            )}
            <span className="flex flex-wrap gap-1.5">
              {issue.labelIds.map((id) => {
                const label = allLabels.find((l) => l.id === id)
                if (!label) return null
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-2"
                  >
                    <span
                      className="size-1.5 rounded-full"
                      style={{ background: label.color }}
                    />
                    {label.name}
                  </span>
                )
              })}
            </span>
          </Row>
        </div>
      </div>
    </aside>
  )
}
