import React, { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import './style.css'
import {
  initialLocale,
  saveLocale,
  translate,
  translateError,
  type Locale,
  type Translate,
} from './i18n.js'
type State = { id: string; name: string; type: string; color: string }
type Issue = {
  id: string
  identifier: string
  title: string
  description: string
  priority: number
  updatedAt: string
  state: State
  assignee?: { name: string } | null
}
const api = async (path: string, init?: RequestInit) => {
  const r = await fetch(path, {
    ...init,
    headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
  })
  const b = await r.json()
  if (!r.ok || !b.ok)
    throw Object.assign(new Error(b.error?.message), { code: b.error?.code })
  return b.data
}
function App() {
  const qc = useQueryClient()
  const [cursor, setCursor] = useState(0),
    [selected, setSelected] = useState<Set<string>>(new Set()),
    [detail, setDetail] = useState<Issue | null>(null),
    [palette, setPalette] = useState(false),
    [help, setHelp] = useState(false),
    [notice, setNotice] = useState('')
  const [locale, setLocale] = useState<Locale>(initialLocale)
  const t: Translate = (key, values) => translate(locale, key, values)
  const errorMessage = (error: { code?: string; message?: string }) =>
    translateError(locale, error)
  const states = useQuery({
    queryKey: ['states'],
    queryFn: () => api('/api/workflow-states'),
  })
  const issues = useQuery({
    queryKey: ['issues'],
    queryFn: () => api('/api/issues'),
  })
  const list: Issue[] = issues.data ?? []
  const update = useMutation({
    mutationFn: ({ id, body }: any) =>
      api(`/api/issues/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    onMutate: async ({ id, body }) => {
      await qc.cancelQueries({ queryKey: ['issues'] })
      const prev = qc.getQueryData<Issue[]>(['issues'])
      qc.setQueryData<Issue[]>(['issues'], (old) =>
        old?.map((i) => (i.id === id ? { ...i, ...body, _pending: true } : i)),
      )
      return { prev }
    },
    onError: (e: any, _, ctx: any) => {
      qc.setQueryData(['issues'], ctx.prev)
      setNotice(errorMessage(e))
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['issues'] }),
  })
  const transition = useMutation({
    mutationFn: ({ id, stateId, updatedAt }: any) =>
      api(`/api/issues/${id}/transition`, {
        method: 'POST',
        body: JSON.stringify({ stateId, updatedAt }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['issues'] }),
    onError: (e: any) => setNotice(errorMessage(e)),
  })
  useEffect(() => {
    const s = new EventSource('/api/events')
    s.addEventListener('dirty', () =>
      qc.invalidateQueries({ queryKey: ['issues'] }),
    )
    return () => s.close()
  }, [qc])
  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])
  const changeLocale = (nextLocale: Locale) => {
    saveLocale(nextLocale)
    setLocale(nextLocale)
  }
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      const active = list[cursor]
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPalette(true)
        return
      }
      if (e.key === '?') return setHelp(true)
      if (e.key === 'Escape') {
        if (selected.size) setSelected(new Set())
        else {
          setDetail(null)
          setPalette(false)
          setHelp(false)
        }
        return
      }
      if (e.key === 'j' || e.key === 'ArrowDown')
        setCursor((c) => Math.min(list.length - 1, c + 1))
      if (e.key === 'k' || e.key === 'ArrowUp')
        setCursor((c) => Math.max(0, c - 1))
      if (e.key === 'Enter' && active) setDetail(active)
      if (e.key === 'x' && active)
        setSelected((s) => {
          const n = new Set(s)
          n.has(active.id) ? n.delete(active.id) : n.add(active.id)
          return n
        })
      if (e.key === 's' && active) {
        const next = states.data?.find((x: State) => x.id !== active.state.id)
        if (next)
          transition.mutate({
            id: active.id,
            stateId: next.id,
            updatedAt: active.updatedAt,
          })
      }
    }
    addEventListener('keydown', on)
    return () => removeEventListener('keydown', on)
  }, [list, cursor, selected, states.data])
  const targets = selected.size
    ? list.filter((i) => selected.has(i.id))
    : list[cursor]
      ? [list[cursor]]
      : []
  const create = async (title: string) => {
    const todo = states.data?.find((x: State) => x.type === 'unstarted')
    await api('/api/issues', {
      method: 'POST',
      body: JSON.stringify({ title, stateId: todo?.id }),
    })
    qc.invalidateQueries({ queryKey: ['issues'] })
    setPalette(false)
  }
  if (issues.error)
    return (
      <main className="center">
        <div>
          <a href="/api/auth/google">{t('signInWithGoogle')}</a>
          <button
            onClick={async () => {
              try {
                await api('/api/auth/development', { method: 'POST' })
                location.reload()
              } catch (e: any) {
                setNotice(errorMessage(e))
              }
            }}
          >
            {t('developmentSignIn')}
          </button>
          <LanguagePicker locale={locale} onChange={changeLocale} t={t} />
          {notice && <p>{notice}</p>}
        </div>
      </main>
    )
  return (
    <main>
      <aside>
        <h1>Trackline</h1>
        <button className="active">{t('allIssues')}</button>
        <button>{t('myIssues')}</button>
        <small>{t('commandHint')}</small>
        <LanguagePicker locale={locale} onChange={changeLocale} t={t} />
      </aside>
      <section>
        <header>
          <div>
            <b>{t('allIssues')}</b>
            <span>
              {selected.size
                ? t('selectedCount', { count: selected.size })
                : t('issueCount', { count: list.length })}
            </span>
          </div>
          <button onClick={() => setPalette(true)}>{t('createIssue')}</button>
        </header>
        {notice && (
          <div className="notice">
            {notice}
            <button onClick={() => setNotice('')}>×</button>
          </div>
        )}
        <div className="list">
          {list.map((i, n) => (
            <button
              className={`row ${n === cursor ? 'focused' : ''} ${selected.has(i.id) ? 'selected' : ''}`}
              key={i.id}
              onClick={() => {
                setCursor(n)
                setDetail(i)
              }}
            >
              <i style={{ background: i.state.color }} />
              <code>{i.identifier}</code>
              <span className="priority">{i.priority || '—'}</span>
              <strong>{i.title}</strong>
              <em>{i.assignee?.name ?? t('unassigned')}</em>
            </button>
          ))}
        </div>
      </section>
      {detail && (
        <aside className="detail">
          <button onClick={() => setDetail(null)}>×</button>
          <code>{detail.identifier}</code>
          <h2>{detail.title}</h2>
          <p>{detail.description || t('noDescription')}</p>
          <label>
            {t('state')}
            <select
              value={detail.state.id}
              onChange={(e) =>
                transition.mutate({
                  id: detail.id,
                  stateId: e.target.value,
                  updatedAt: detail.updatedAt,
                })
              }
            >
              {states.data?.map((s: State) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('priority')}
            <select
              value={detail.priority}
              onChange={(e) =>
                update.mutate({
                  id: detail.id,
                  body: {
                    priority: Number(e.target.value),
                    updatedAt: detail.updatedAt,
                  },
                })
              }
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {
                    [
                      t('priorityNone'),
                      t('priorityUrgent'),
                      t('priorityHigh'),
                      t('priorityMedium'),
                      t('priorityLow'),
                    ][n]
                  }
                </option>
              ))}
            </select>
          </label>
        </aside>
      )}
      {palette && (
        <Palette
          onClose={() => setPalette(false)}
          onCreate={create}
          targets={targets}
          t={t}
        />
      )}
      {help && (
        <div className="modal" onClick={() => setHelp(false)}>
          <div onClick={(e) => e.stopPropagation()}>
            <h2>{t('keyboardShortcuts')}</h2>
            <p>{t('shortcutNavigation')}</p>
            <p>{t('shortcutActions')}</p>
          </div>
        </div>
      )}
    </main>
  )
}
function Palette({ onClose, onCreate, targets, t }: any) {
  const [value, setValue] = useState('')
  return (
    <div className="modal">
      <div className="palette">
        <input
          autoFocus
          placeholder={t('searchOrCreate')}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onClose()
            if (e.key === 'Enter' && value.trim()) onCreate(value.trim())
          }}
        />
        {value && (
          <button onClick={() => onCreate(value)}>
            {t('createNewIssue', { title: value })}
          </button>
        )}
        <small>
          {targets.length
            ? t('applyToSelected', { count: targets.length })
            : t('createTodo')}
        </small>
      </div>
    </div>
  )
}
function LanguagePicker({
  locale,
  onChange,
  t,
}: {
  locale: Locale
  onChange: (locale: Locale) => void
  t: Translate
}) {
  return (
    <label className="language-picker">
      {t('language')}
      <select
        aria-label={t('language')}
        value={locale}
        onChange={(event) => onChange(event.target.value as Locale)}
      >
        <option value="zh-TW">{t('traditionalChinese')}</option>
        <option value="en">{t('english')}</option>
      </select>
    </label>
  )
}
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={new QueryClient()}>
    <App />
  </QueryClientProvider>,
)
