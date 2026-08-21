import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CornerDownLeft, Plus, Search } from 'lucide-react'
import { fuzzyScore } from '../lib/fuzzy'

export type Command = {
  id: string
  section: string
  label: string
  hint?: string
  render?: () => ReactNode
  run: () => void
}

type Props = {
  commands: Command[]
  /** 沒有目標 issue 時（清單為空）仍可建立 */
  onCreate: (title: string) => void
  onClose: () => void
}

const MAX_ROWS = 60

export const CommandPalette = ({ commands, onCreate, onClose }: Props) => {
  const [query, setQuery] = useState('')
  const [createMode, setCreateMode] = useState(false)
  const [cursor, setCursor] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const rows = useMemo(() => {
    if (createMode) return []
    const scored = commands
      .map((c) => ({
        c,
        s: fuzzyScore(query, `${c.label} ${c.hint ?? ''} ${c.section}`),
      }))
      .filter((r): r is { c: Command; s: number } => r.s !== null)
    scored.sort((a, b) => b.s - a.s)
    // 依 section 收攏（section 的順序 = 該 section 的最高分），標題才不會交錯重複
    const order: string[] = []
    const bucket = new Map<string, Command[]>()
    for (const { c } of scored) {
      if (!bucket.has(c.section)) {
        bucket.set(c.section, [])
        order.push(c.section)
      }
      bucket.get(c.section)!.push(c)
    }
    const list = order
      .flatMap((section) => bucket.get(section)!)
      .slice(0, MAX_ROWS)
    if (query.trim()) {
      list.unshift({
        id: '__create',
        section: '建立',
        label: `建立新 issue「${query.trim()}」`,
        render: () => <Plus size={14} className="text-accent" />,
        run: () => onCreate(query.trim()),
      })
    }
    return list
  }, [commands, query, createMode, onCreate])

  useEffect(() => setCursor(0), [query, createMode])
  useEffect(() => {
    listRef.current
      ?.querySelector('[data-cursor="true"]')
      ?.scrollIntoView({ block: 'nearest' })
  }, [cursor, rows])

  const submit = () => {
    if (createMode) {
      if (query.trim()) {
        onCreate(query.trim())
        onClose()
      }
      return
    }
    const cmd = rows[cursor]
    if (!cmd) return
    cmd.run()
    onClose()
  }

  let lastSection = ''

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]"
      onMouseDown={onClose}
      role="presentation"
    >
      <div
        className="mx-auto mt-[12vh] w-[38rem] max-w-[92vw] overflow-hidden rounded-xl border border-line bg-raised shadow-2xl shadow-black/70"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="命令面板"
      >
        <div className="flex items-center gap-2.5 border-b border-line px-4">
          {createMode ? (
            <Plus size={16} className="text-accent" />
          ) : (
            <Search size={16} className="text-ink-3" />
          )}
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              createMode ? '新 issue 的標題…' : '執行命令或搜尋 issue…'
            }
            aria-label="命令面板輸入"
            className="w-full bg-transparent py-3.5 text-[14px] text-ink outline-none placeholder:text-ink-3"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) {
                e.preventDefault()
                setCursor((c) => Math.min(c + 1, rows.length - 1))
              } else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) {
                e.preventDefault()
                setCursor((c) => Math.max(c - 1, 0))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                submit()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                e.stopPropagation()
                if (createMode) {
                  setCreateMode(false)
                  setQuery('')
                } else onClose()
              }
            }}
          />
          {createMode && (
            <span className="shrink-0 text-[11px] text-ink-3">Esc 返回</span>
          )}
        </div>

        {createMode ? (
          <div className="flex items-center gap-2 px-4 py-6 text-[13px] text-ink-3">
            <CornerDownLeft size={14} />
            Enter 建立到 Todo，優先級 No priority
          </div>
        ) : (
          <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-1.5" role="listbox">
            {rows.length === 0 && (
              <div className="px-3 py-6 text-center text-[13px] text-ink-3">
                沒有符合的命令
              </div>
            )}
            {rows.map((cmd, i) => {
              const header = cmd.section !== lastSection ? cmd.section : null
              lastSection = cmd.section
              return (
                <div key={cmd.id}>
                  {header && (
                    <div className="px-2.5 pb-1 pt-2.5 text-[10px] font-medium uppercase tracking-wide text-ink-3">
                      {header}
                    </div>
                  )}
                  <button
                    type="button"
                    role="option"
                    aria-selected={i === cursor}
                    data-cursor={i === cursor}
                    onMouseMove={() => setCursor(i)}
                    onClick={() => {
                      cmd.run()
                      onClose()
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] ${
                      i === cursor ? 'bg-hover text-ink' : 'text-ink-2'
                    }`}
                  >
                    {cmd.render?.()}
                    <span className="flex-1 truncate">{cmd.label}</span>
                    {cmd.hint && (
                      <span className="shrink-0 text-[11px] text-ink-3">
                        {cmd.hint}
                      </span>
                    )}
                  </button>
                </div>
              )
            })}
          </div>
        )}

        <footer className="flex items-center gap-4 border-t border-line px-4 py-2 text-[11px] text-ink-3">
          <span>↑↓ 移動</span>
          <span>Enter 執行</span>
          <span>Esc 關閉</span>
          <button
            type="button"
            onClick={() => {
              setCreateMode(true)
              setQuery('')
            }}
            className="ml-auto rounded px-1.5 py-0.5 text-accent hover:bg-hover"
          >
            建立新 issue
          </button>
        </footer>
      </div>
    </div>
  )
}
