import type { Issue } from '../data/seed'
import { STATE_META } from '../lib/domain'
import type { Group } from '../lib/grouping'
import type { FieldKind } from '../lib/useIssues'
import { IssueRow } from './IssueRow'

type Props = {
  groups: Group[]
  cursorId: string | null
  selected: Set<string>
  selectionMode: boolean
  isPending: (id: string, kind: FieldKind) => boolean
  isSettled: (id: string, kind: FieldKind) => boolean
  onActivate: (issue: Issue) => void
  onToggleSelect: (issue: Issue) => void
  registerRef: (id: string, el: HTMLDivElement | null) => void
}

export const IssueList = ({
  groups,
  cursorId,
  selected,
  selectionMode,
  isPending,
  isSettled,
  onActivate,
  onToggleSelect,
  registerRef,
}: Props) => (
  <div role="table" aria-label="Issue 清單" className="pb-24">
    {groups.map((group) => {
      const { Icon, color } = STATE_META[group.state.type]
      return (
        <section key={group.state.id}>
          <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line-soft bg-surface/95 px-3 py-1.5 backdrop-blur">
            <Icon size={14} color={color} />
            <h2 className="text-[12px] font-medium text-ink">
              {group.state.name}
            </h2>
            <span className="text-[12px] tabular-nums text-ink-3">
              {group.issues.length}
            </span>
          </header>
          <div className="divide-y divide-line-soft">
            {group.issues.map((issue) => (
              <IssueRow
                key={issue.id}
                issue={issue}
                isCursor={issue.id === cursorId}
                isSelected={selected.has(issue.id)}
                selectionMode={selectionMode}
                isPending={isPending}
                isSettled={isSettled}
                onActivate={() => onActivate(issue)}
                onToggleSelect={() => onToggleSelect(issue)}
                registerRef={registerRef}
              />
            ))}
          </div>
        </section>
      )
    })}
  </div>
)
