import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Issue, Priority } from './data/seed'
import {
  ISSUE_PREFIX,
  labels as allLabels,
  users,
  workflowStates,
} from './data/seed'
import { PRIORITY_META, STATE_META, stateById } from './lib/domain'
import { flatten, groupIssues } from './lib/grouping'
import type { FieldKind } from './lib/useIssues'
import { FAKE_LATENCY_MS, useIssues } from './lib/useIssues'
import { Avatar } from './components/Avatar'
import { CommandPalette, type Command } from './components/CommandPalette'
import { DetailPanel } from './components/DetailPanel'
import { IssueList } from './components/IssueList'
import { Picker, type PickerOption } from './components/Picker'
import { Sidebar } from './components/Sidebar'
import { ShortcutHelp } from './components/ShortcutHelp'

type PickerKind = Exclude<FieldKind, 'create'>

const isTypingTarget = (el: EventTarget | null) =>
  el instanceof HTMLElement &&
  (el.tagName === 'INPUT' ||
    el.tagName === 'TEXTAREA' ||
    el.isContentEditable)

export default function App() {
  const { issues, patchIssues, toggleLabel, createIssue, isPending, isSettled } =
    useIssues()

  const groups = useMemo(() => groupIssues(issues), [issues])
  const ordered = useMemo(() => flatten(groups), [groups])

  const [cursorId, setCursorId] = useState<string | null>(
    ordered[0]?.id ?? null,
  )
  const [detailOpen, setDetailOpen] = useState(false)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [picker, setPicker] = useState<PickerKind | null>(null)
  const [anchor, setAnchor] = useState<DOMRect | null>(null)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const rowRefs = useRef(new Map<string, HTMLDivElement>())
  const registerRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) rowRefs.current.set(id, el)
    else rowRefs.current.delete(id)
  }, [])

  const cursorIssue = issues.find((i) => i.id === cursorId) ?? null

  /** 有多選就作用在整批，否則作用在游標那一列 */
  const targets = useMemo(
    () =>
      selected.size > 0
        ? ordered.filter((i) => selected.has(i.id)).map((i) => i.id)
        : cursorId
          ? [cursorId]
          : [],
    [selected, ordered, cursorId],
  )

  const scrollCursorIntoView = useCallback((id: string) => {
    rowRefs.current.get(id)?.scrollIntoView({ block: 'nearest' })
  }, [])

  const move = useCallback(
    (delta: number) => {
      if (ordered.length === 0) return
      const idx = ordered.findIndex((i) => i.id === cursorId)
      const next = Math.min(
        Math.max((idx === -1 ? 0 : idx) + delta, 0),
        ordered.length - 1,
      )
      const id = ordered[next].id
      setCursorId(id)
      scrollCursorIntoView(id)
    },
    [ordered, cursorId, scrollCursorIntoView],
  )

  const openPicker = useCallback(
    (kind: PickerKind) => {
      if (targets.length === 0) return
      const el = cursorId ? rowRefs.current.get(cursorId) : null
      setAnchor(el?.getBoundingClientRect() ?? null)
      setPicker(kind)
    },
    [targets, cursorId],
  )

  const overlayOpen = picker !== null || paletteOpen || helpOpen

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPicker(null)
        setHelpOpen(false)
        setPaletteOpen(true)
        return
      }
      if (isTypingTarget(e.target) || overlayOpen) return
      if (e.metaKey || e.ctrlKey || e.altKey) return

      switch (e.key) {
        case 'j':
        case 'ArrowDown':
          e.preventDefault()
          move(1)
          break
        case 'k':
        case 'ArrowUp':
          e.preventDefault()
          move(-1)
          break
        case 'Enter':
          e.preventDefault()
          if (cursorId) setDetailOpen(true)
          break
        case 'Escape':
          e.preventDefault()
          // 逐層關閉：先清選取，再關 detail
          if (selected.size > 0) setSelected(new Set())
          else setDetailOpen(false)
          break
        case 'x':
          e.preventDefault()
          if (cursorId) {
            setSelected((prev) => {
              const next = new Set(prev)
              if (next.has(cursorId)) next.delete(cursorId)
              else next.add(cursorId)
              return next
            })
          }
          break
        case 's':
          e.preventDefault()
          openPicker('state')
          break
        case 'a':
          e.preventDefault()
          openPicker('assignee')
          break
        case 'p':
          e.preventDefault()
          openPicker('priority')
          break
        case 'l':
          e.preventDefault()
          openPicker('labels')
          break
        case '?':
          e.preventDefault()
          setHelpOpen(true)
          break
        default:
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [move, cursorId, selected, openPicker, overlayOpen])

  const activate = useCallback((issue: Issue) => {
    setCursorId(issue.id)
    setDetailOpen(true)
  }, [])

  const toggleSelect = useCallback((issue: Issue) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(issue.id)) next.delete(issue.id)
      else next.add(issue.id)
      return next
    })
  }, [])

  const pickerOptions = useMemo((): PickerOption[] => {
    const first = issues.find((i) => i.id === targets[0]) ?? null
    switch (picker) {
      case 'state':
        return workflowStates.map((s) => {
          const { Icon, color } = STATE_META[s.type]
          return {
            id: s.id,
            label: s.name,
            checked: first?.stateId === s.id,
            render: () => <Icon size={15} color={color} />,
          }
        })
      case 'assignee':
        return [
          {
            id: '__none',
            label: '未指派',
            checked: first?.assigneeId === null,
            render: () => <Avatar user={null} size={18} />,
          },
          ...users.map((u) => ({
            id: u.id,
            label: u.name,
            checked: first?.assigneeId === u.id,
            render: () => <Avatar user={u} size={18} />,
          })),
        ]
      case 'priority':
        return ([1, 2, 3, 4, 0] as Priority[]).map((p) => {
          const meta = PRIORITY_META[p]
          return {
            id: String(p),
            label: meta.label,
            checked: first?.priority === p,
            render: () => <meta.Icon size={15} color={meta.color} />,
          }
        })
      case 'labels':
        return allLabels.map((l) => ({
          id: l.id,
          label: l.name,
          checked: first?.labelIds.includes(l.id) ?? false,
          render: () => (
            <span
              className="size-2 rounded-full"
              style={{ background: l.color }}
            />
          ),
        }))
      default:
        return []
    }
  }, [picker, issues, targets])

  const onPick = useCallback(
    (id: string) => {
      if (!picker || targets.length === 0) return
      if (picker === 'state') patchIssues(targets, { stateId: id }, 'state')
      else if (picker === 'assignee')
        patchIssues(
          targets,
          { assigneeId: id === '__none' ? null : id },
          'assignee',
        )
      else if (picker === 'priority')
        patchIssues(targets, { priority: Number(id) as Priority }, 'priority')
      else if (picker === 'labels') toggleLabel(targets, id)
    },
    [picker, targets, patchIssues, toggleLabel],
  )

  const commands = useMemo((): Command[] => {
    const scope =
      selected.size > 0 ? `${selected.size} 張` : cursorIssue ? '這張票' : ''
    const cmds: Command[] = []

    if (targets.length > 0) {
      for (const s of workflowStates) {
        const { Icon, color } = STATE_META[s.type]
        cmds.push({
          id: `state-${s.id}`,
          section: '改狀態',
          label: `狀態改為 ${s.name}`,
          hint: scope,
          render: () => <Icon size={14} color={color} />,
          run: () => patchIssues(targets, { stateId: s.id }, 'state'),
        })
      }
      cmds.push({
        id: 'assignee-none',
        section: '改指派',
        label: '取消指派',
        hint: scope,
        render: () => <Avatar user={null} size={16} />,
        run: () => patchIssues(targets, { assigneeId: null }, 'assignee'),
      })
      for (const u of users) {
        cmds.push({
          id: `assignee-${u.id}`,
          section: '改指派',
          label: `指派給 ${u.name}`,
          hint: scope,
          render: () => <Avatar user={u} size={16} />,
          run: () => patchIssues(targets, { assigneeId: u.id }, 'assignee'),
        })
      }
      for (const p of [1, 2, 3, 4, 0] as Priority[]) {
        const meta = PRIORITY_META[p]
        cmds.push({
          id: `priority-${p}`,
          section: '改優先級',
          label: `優先級改為 ${meta.label}`,
          hint: scope,
          render: () => <meta.Icon size={14} color={meta.color} />,
          run: () => patchIssues(targets, { priority: p }, 'priority'),
        })
      }
    }

    for (const issue of ordered) {
      const state = stateById(issue.stateId)
      const { Icon, color } = STATE_META[state.type]
      cmds.push({
        id: `goto-${issue.id}`,
        section: '跳到 issue',
        label: `${ISSUE_PREFIX}-${issue.number} ${issue.title}`,
        hint: state.name,
        render: () => <Icon size={14} color={color} />,
        run: () => {
          setCursorId(issue.id)
          setDetailOpen(true)
          requestAnimationFrame(() => scrollCursorIntoView(issue.id))
        },
      })
    }

    return cmds
  }, [
    targets,
    selected,
    cursorIssue,
    ordered,
    patchIssues,
    scrollCursorIntoView,
  ])

  const onCreate = useCallback(
    (title: string) => {
      const id = createIssue(title)
      setCursorId(id)
      setSelected(new Set())
      setDetailOpen(true)
      requestAnimationFrame(() => scrollCursorIntoView(id))
    },
    [createIssue, scrollCursorIntoView],
  )

  return (
    <div className="flex h-full bg-canvas text-ink">
      <Sidebar total={issues.length} />

      <main className="flex min-w-0 flex-1 flex-col bg-surface">
        <header className="flex items-center gap-3 border-b border-line px-4 py-2.5">
          <h1 className="text-[13px] font-medium text-ink">All issues</h1>
          <span className="text-[12px] tabular-nums text-ink-3">
            {issues.length}
          </span>
          <span className="ml-auto text-[11px] text-ink-3">
            假延遲 {FAKE_LATENCY_MS}ms · <kbd className="rounded border border-line px-1">⌘K</kbd> 命令面板
          </span>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <IssueList
            groups={groups}
            cursorId={cursorId}
            selected={selected}
            selectionMode={selected.size > 0}
            isPending={isPending}
            isSettled={isSettled}
            onActivate={activate}
            onToggleSelect={toggleSelect}
            registerRef={registerRef}
          />
        </div>

        <footer className="flex items-center gap-4 border-t border-line px-4 py-1.5 text-[11px] text-ink-3">
          {selected.size > 0 ? (
            <span className="text-accent">
              已選取 {selected.size} 張 · s / a / p / l 批次修改 · Esc 取消選取
            </span>
          ) : (
            <span>j k 移動 · Enter 開啟 · x 多選 · s a p l 修改 · ? 快捷鍵</span>
          )}
        </footer>
      </main>

      {detailOpen && cursorIssue && (
        <DetailPanel
          issue={cursorIssue}
          isPending={isPending}
          isSettled={isSettled}
          onClose={() => setDetailOpen(false)}
          onOpenPicker={openPicker}
        />
      )}

      {picker && (
        <Picker
          title={
            picker === 'state'
              ? '改狀態…'
              : picker === 'assignee'
                ? '指派給…'
                : picker === 'priority'
                  ? '設優先級…'
                  : '切換標籤…'
          }
          options={pickerOptions}
          anchor={anchor}
          multi={picker === 'labels'}
          onPick={onPick}
          onClose={() => setPicker(null)}
        />
      )}

      {paletteOpen && (
        <CommandPalette
          commands={commands}
          onCreate={onCreate}
          onClose={() => setPaletteOpen(false)}
        />
      )}

      {helpOpen && <ShortcutHelp onClose={() => setHelpOpen(false)} />}
    </div>
  )
}
