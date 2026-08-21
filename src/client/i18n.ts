export const supportedLocales = ['zh-TW', 'en'] as const
export type Locale = (typeof supportedLocales)[number]
export type TranslationKey = keyof typeof messages.en
export type Translate = (
  key: TranslationKey,
  values?: Record<string, string | number>,
) => string

const storageKey = 'trackline.locale'

const errorKeys = {
  STALE_WRITE: 'staleWrite',
  VALIDATION_FAILED: 'validationFailed',
  UNAUTHORIZED: 'unauthorized',
  FORBIDDEN: 'forbidden',
  ISSUE_NOT_FOUND: 'issueNotFound',
  INTERNAL: 'internalError',
} as const

const messages = {
  en: {
    staleWrite: 'This issue changed. Reload and try again.',
    validationFailed: 'The submitted data is invalid.',
    unauthorized: 'Please sign in first.',
    forbidden: 'You do not have permission for this action.',
    issueNotFound: 'Issue not found.',
    internalError: 'The system cannot process this request right now.',
    signInWithGoogle: 'Sign in with Google Workspace',
    developmentSignIn: 'Development sign in',
    allIssues: 'All issues',
    myIssues: 'My issues',
    commandHint: '⌘K command palette · ? shortcuts',
    issueCount: '{count} issues',
    selectedCount: '{count} selected',
    createIssue: 'Create issue',
    unassigned: 'Unassigned',
    noDescription: 'No description yet',
    state: 'State',
    priority: 'Priority',
    priorityNone: 'None',
    priorityUrgent: 'Urgent',
    priorityHigh: 'High',
    priorityMedium: 'Medium',
    priorityLow: 'Low',
    keyboardShortcuts: 'Keyboard shortcuts',
    shortcutNavigation:
      'j / k move · Enter open · x multi-select · s change state',
    shortcutActions: 'a assign · p priority · l labels · Esc closes one layer',
    searchOrCreate: 'Search or create an issue…',
    createNewIssue: 'Create new issue “{title}”',
    applyToSelected: 'Actions will apply to {count} selected issues',
    createTodo: 'Enter a name to create a Todo issue',
    language: 'Language',
    english: 'English',
    traditionalChinese: '繁體中文',
  },
  'zh-TW': {
    staleWrite: '此列已變更，請重新載入。',
    validationFailed: '輸入資料不符合格式。',
    unauthorized: '請先登入。',
    forbidden: '你沒有執行此操作的權限。',
    issueNotFound: '找不到此 issue。',
    internalError: '系統暫時無法處理請求。',
    signInWithGoogle: '使用 Google Workspace 登入',
    developmentSignIn: '本機開發登入',
    allIssues: '所有 Issues',
    myIssues: '我的 Issues',
    commandHint: '⌘K 命令面板　? 快捷鍵',
    issueCount: '{count} 項',
    selectedCount: '{count} 已選取',
    createIssue: '建立 issue',
    unassigned: '未指派',
    noDescription: '尚無描述',
    state: '狀態',
    priority: '優先級',
    priorityNone: '無',
    priorityUrgent: '緊急',
    priorityHigh: '高',
    priorityMedium: '中',
    priorityLow: '低',
    keyboardShortcuts: '鍵盤快捷鍵',
    shortcutNavigation: 'j / k 移動　Enter 開啟　x 多選　s 改狀態',
    shortcutActions: 'a 指派　p 優先級　l 標籤　Esc 逐層關閉',
    searchOrCreate: '搜尋或建立 issue…',
    createNewIssue: '建立新 issue「{title}」',
    applyToSelected: '動作會套用到 {count} 個選取 issue',
    createTodo: '輸入名稱建立 Todo issue',
    language: '語言',
    english: 'English',
    traditionalChinese: '繁體中文',
  },
} as const

/** Uses a saved preference first, then the browser's preferred supported locale. */
export function initialLocale(): Locale {
  const saved = localStorage.getItem(storageKey)
  if (supportedLocales.includes(saved as Locale)) return saved as Locale
  return navigator.languages.some((language) => language.startsWith('zh'))
    ? 'zh-TW'
    : 'en'
}

export function saveLocale(locale: Locale) {
  localStorage.setItem(storageKey, locale)
}

export function translate(
  locale: Locale,
  key: TranslationKey,
  values: Record<string, string | number> = {},
) {
  return messages[locale][key].replace(/\{(\w+)\}/g, (_, name) =>
    String(values[name] ?? `{${name}}`),
  )
}

/** Maps stable server codes to UI copy without making the API response locale-dependent. */
export function translateError(
  locale: Locale,
  error: { code?: string; message?: string },
) {
  const key = error.code && errorKeys[error.code as keyof typeof errorKeys]
  return key
    ? translate(locale, key)
    : (error.message ?? translate(locale, 'internalError'))
}
