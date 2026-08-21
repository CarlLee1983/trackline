import { Boxes, Inbox, ListFilter, SquareKanban, Tag, User } from 'lucide-react'
import { ISSUE_PREFIX } from '../data/seed'

const views = [
  { icon: Inbox, label: 'Inbox', hint: '' },
  { icon: User, label: 'My issues', hint: '' },
  { icon: ListFilter, label: 'All issues', hint: '', active: true },
  { icon: SquareKanban, label: 'Board', hint: '' },
  { icon: Tag, label: 'Labels', hint: '' },
]

export const Sidebar = ({ total }: { total: number }) => (
  <nav
    aria-label="視圖切換"
    className="flex w-56 shrink-0 flex-col gap-1 border-r border-line bg-canvas px-2 py-3"
  >
    <div className="mb-3 flex items-center gap-2 px-2">
      <span className="flex size-6 items-center justify-center rounded bg-accent text-[12px] font-semibold text-canvas">
        <Boxes size={14} />
      </span>
      <span className="text-[13px] font-semibold text-ink">Trackline</span>
      <span className="ml-auto rounded border border-line px-1.5 py-0.5 text-[10px] text-ink-3">
        {ISSUE_PREFIX}
      </span>
    </div>

    {views.map(({ icon: Icon, label, active }) => (
      <button
        key={label}
        type="button"
        aria-current={active ? 'page' : undefined}
        className={`flex items-center gap-2.5 rounded px-2 py-1.5 text-left text-[13px] ${
          active ? 'bg-hover text-ink' : 'text-ink-2 hover:bg-surface'
        }`}
      >
        <Icon size={15} />
        <span className="flex-1">{label}</span>
        {active && (
          <span className="tabular-nums text-[11px] text-ink-3">{total}</span>
        )}
      </button>
    ))}

    <div className="mt-auto space-y-1 px-2 text-[11px] leading-5 text-ink-3">
      <p className="text-ink-2">原型：只驗鍵盤體感</p>
      <p>假資料、無後端、變更不會保存</p>
      <p>
        <kbd className="rounded border border-line px-1">?</kbd> 顯示快捷鍵
      </p>
    </div>
  </nav>
)
