import { memo } from 'react'
import { Check } from 'lucide-react'
import type { Issue, User } from '../data/seed'
import { ISSUE_PREFIX, labels as allLabels, users } from '../data/seed'
import { PRIORITY_META, STATE_META, relativeTime, stateById } from '../lib/domain'
import type { FieldKind } from '../lib/useIssues'
import { Avatar } from './Avatar'

type Props = {
  issue: Issue
  isCursor: boolean
  isSelected: boolean
  selectionMode: boolean
  isPending: (id: string, kind: FieldKind) => boolean
  isSettled: (id: string, kind: FieldKind) => boolean
  onActivate: () => void
  onToggleSelect: () => void
  registerRef: (id: string, el: HTMLDivElement | null) => void
}

const userById = (id: string | null): User | null =>
  id ? (users.find((u) => u.id === id) ?? null) : null

export const IssueRow = memo(function IssueRow({
  issue,
  isCursor,
  isSelected,
  selectionMode,
  isPending,
  isSettled,
  onActivate,
  onToggleSelect,
  registerRef,
}: Props) {
  const state = stateById(issue.stateId)
  const { Icon: StateIcon, color: stateColor } = STATE_META[state.type]
  const { Icon: PrioIcon, color: prioColor, label: prioLabel } =
    PRIORITY_META[issue.priority]
  const assignee = userById(issue.assigneeId)

  const mark = (kind: FieldKind) =>
    [
      'inline-flex items-center rounded transition-opacity',
      isPending(issue.id, kind) ? 'opacity-45' : '',
      isSettled(issue.id, kind) ? 'tl-settle' : '',
    ].join(' ')

  return (
    <div
      ref={(el) => registerRef(issue.id, el)}
      role="row"
      aria-selected={isCursor}
      onClick={onActivate}
      className={`group flex h-9 cursor-default items-center gap-2.5 border-l-2 px-3 text-[13px] ${
        isCursor
          ? 'border-l-accent bg-hover'
          : 'border-l-transparent hover:bg-surface'
      } ${isSelected ? 'bg-accent-dim/25' : ''}`}
    >
      {selectionMode && (
        <button
          type="button"
          aria-label={isSelected ? '取消選取' : '選取'}
          onClick={(e) => {
            e.stopPropagation()
            onToggleSelect()
          }}
          className={`flex size-4 shrink-0 items-center justify-center rounded-sm border ${
            isSelected
              ? 'border-accent bg-accent text-canvas'
              : 'border-line text-transparent'
          }`}
        >
          <Check size={11} strokeWidth={3} />
        </button>
      )}

      <span className={mark('priority')} title={prioLabel}>
        <PrioIcon size={15} color={prioColor} aria-label={prioLabel} />
      </span>

      <span className="w-16 shrink-0 font-medium tabular-nums text-ink-3">
        {ISSUE_PREFIX}-{issue.number}
      </span>

      <span className={mark('state')} title={state.name}>
        <StateIcon size={15} color={stateColor} aria-label={state.name} />
      </span>

      <span className="min-w-0 flex-1 truncate text-ink">{issue.title}</span>

      <span className={`${mark('labels')} gap-1.5`}>
        {issue.labelIds.map((id) => {
          const label = allLabels.find((l) => l.id === id)
          if (!label) return null
          return (
            <span
              key={id}
              className="hidden items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px] text-ink-2 md:inline-flex"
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

      <span className="w-20 shrink-0 text-right text-[11px] text-ink-3">
        {relativeTime(issue.updatedAt)}
      </span>

      <span className={mark('assignee')}>
        <Avatar user={assignee} />
      </span>
    </div>
  )
})
