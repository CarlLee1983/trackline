import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Check } from 'lucide-react'
import { fuzzyScore } from '../lib/fuzzy'

export type PickerOption = {
  id: string
  label: string
  hint?: string
  checked?: boolean
  render?: () => ReactNode
}

type Props = {
  title: string
  options: PickerOption[]
  anchor: DOMRect | null
  /** true 時選取後不關閉（label 多選） */
  multi?: boolean
  onPick: (id: string) => void
  onClose: () => void
}

const WIDTH = 260

export const Picker = ({ title, options, anchor, multi, onPick, onClose }: Props) => {
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const filtered = useMemo(() => {
    if (!query.trim()) return options
    return options
      .map((o) => ({ o, s: fuzzyScore(query, o.label) }))
      .filter((r): r is { o: PickerOption; s: number } => r.s !== null)
      .sort((a, b) => b.s - a.s)
      .map((r) => r.o)
  }, [options, query])

  useEffect(() => setCursor(0), [query])

  useEffect(() => {
    listRef.current
      ?.querySelector('[data-cursor="true"]')
      ?.scrollIntoView({ block: 'nearest' })
  }, [cursor, filtered])

  const top = anchor ? Math.min(anchor.bottom + 6, window.innerHeight - 320) : 120
  const left = anchor
    ? Math.min(anchor.left + 40, window.innerWidth - WIDTH - 24)
    : 320

  return (
    <div
      className="fixed inset-0 z-40"
      onMouseDown={onClose}
      role="presentation"
    >
      <div
        className="absolute rounded-lg border border-line bg-raised shadow-2xl shadow-black/60"
        style={{ top, left, width: WIDTH }}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-label={title}
      >
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={title}
          aria-label={title}
          className="w-full border-b border-line-soft bg-transparent px-3 py-2.5 text-[13px] text-ink outline-none placeholder:text-ink-3"
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || (e.key === 'n' && e.ctrlKey)) {
              e.preventDefault()
              setCursor((c) => Math.min(c + 1, filtered.length - 1))
            } else if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey)) {
              e.preventDefault()
              setCursor((c) => Math.max(c - 1, 0))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              const opt = filtered[cursor]
              if (opt) {
                onPick(opt.id)
                if (!multi) onClose()
              }
            } else if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              onClose()
            }
          }}
        />
        <div ref={listRef} className="max-h-64 overflow-y-auto p-1" role="listbox">
          {filtered.length === 0 && (
            <div className="px-3 py-4 text-[13px] text-ink-3">沒有符合的項目</div>
          )}
          {filtered.map((opt, i) => (
            <button
              key={opt.id}
              type="button"
              role="option"
              aria-selected={i === cursor}
              data-cursor={i === cursor}
              onMouseMove={() => setCursor(i)}
              onClick={() => {
                onPick(opt.id)
                if (!multi) onClose()
              }}
              className={`flex w-full items-center gap-2.5 rounded px-2.5 py-1.5 text-left text-[13px] ${
                i === cursor ? 'bg-hover text-ink' : 'text-ink-2'
              }`}
            >
              {opt.render?.()}
              <span className="flex-1 truncate">{opt.label}</span>
              {opt.hint && <span className="text-[11px] text-ink-3">{opt.hint}</span>}
              {opt.checked && <Check size={13} className="text-accent" />}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
