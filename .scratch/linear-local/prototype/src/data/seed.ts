// 假資料。原型無後端、無 API 呼叫，全部寫死在這個檔案。
// 形狀刻意貼著票 06 的 schema，好讓之後接真後端時只換資料來源。

export const ISSUE_PREFIX = 'CMG'

export type StateType =
  | 'backlog'
  | 'unstarted'
  | 'started'
  | 'completed'
  | 'canceled'

/** 票 06：0 No priority / 1 Urgent / 2 High / 3 Medium / 4 Low */
export type Priority = 0 | 1 | 2 | 3 | 4

export type User = {
  id: string
  name: string
  initials: string
  /** 頭像用純 CSS 色塊 + 縮寫，不引入任何外部圖片 */
  tint: string
}

export type WorkflowState = {
  id: string
  name: string
  type: StateType
  position: number
}

export type Label = {
  id: string
  name: string
  color: string
}

export type Issue = {
  id: string
  number: number
  title: string
  description: string
  priority: Priority
  stateId: string
  assigneeId: string | null
  labelIds: string[]
  createdAt: string
  updatedAt: string
}

export const users: User[] = [
  { id: 'u1', name: '陳彥廷', initials: 'YT', tint: '#35b5a8' },
  { id: 'u2', name: '林思妤', initials: 'SY', tint: '#e0a53c' },
  { id: 'u3', name: '黃家豪', initials: 'CH', tint: '#7d8ce0' },
  { id: 'u4', name: '吳孟樺', initials: 'MH', tint: '#e0603c' },
  { id: 'u5', name: '蔡宇軒', initials: 'YH', tint: '#56b273' },
  { id: 'u6', name: '鄭乃文', initials: 'NW', tint: '#c06ec0' },
]

/** 種子資料五列，與票 06 的 workflow_states 一致 */
export const workflowStates: WorkflowState[] = [
  { id: 's-backlog', name: 'Backlog', type: 'backlog', position: 0 },
  { id: 's-todo', name: 'Todo', type: 'unstarted', position: 1 },
  { id: 's-progress', name: 'In Progress', type: 'started', position: 2 },
  { id: 's-done', name: 'Done', type: 'completed', position: 3 },
  { id: 's-canceled', name: 'Canceled', type: 'canceled', position: 4 },
]

export const labels: Label[] = [
  { id: 'l-bug', name: 'bug', color: '#e0603c' },
  { id: 'l-feature', name: 'feature', color: '#35b5a8' },
  { id: 'l-infra', name: 'infra', color: '#7d8ce0' },
  { id: 'l-design', name: 'design', color: '#c06ec0' },
  { id: 'l-perf', name: 'performance', color: '#e0a53c' },
  { id: 'l-docs', name: 'docs', color: '#98a1aa' },
  { id: 'l-security', name: 'security', color: '#e04c6e' },
]

const NOW = new Date('2026-08-21T11:30:00+08:00').getTime()
const mins = (n: number) => new Date(NOW - n * 60_000).toISOString()

type Row = [string, Priority, string, string | null, string[], number]

// [title, priority, stateId, assigneeId, labelIds, updated 幾分鐘前]
const rows: Row[] = [
  ['鍵盤焦點在 detail panel 關閉後沒有回到原本那一列', 1, 's-progress', 'u1', ['l-bug'], 7],
  ['命令面板的模糊搜尋要支援 identifier 直接跳轉', 2, 's-progress', 'u3', ['l-feature'], 22],
  ['issue 清單捲動到 800 列以上時掉幀', 2, 's-progress', 'u5', ['l-perf'], 41],
  ['Google OAuth 限制在公司 Workspace 網域', 1, 's-progress', 'u2', ['l-security', 'l-infra'], 55],
  ['SSE 斷線後的重連退避策略', 2, 's-todo', 'u1', ['l-infra'], 96],
  ['樂觀更新失敗時的 rollback 與 toast', 2, 's-todo', 'u4', ['l-feature'], 130],
  ['狀態切換要在同一交易內關舊 span、開新 span', 1, 's-todo', 'u3', ['l-infra'], 168],
  ['sub-issue 在清單中的縮排呈現', 3, 's-todo', 'u6', ['l-design'], 210],
  ['label 選單支援輸入即篩選', 3, 's-todo', 'u2', ['l-feature'], 245],
  ['優先級排序：0 要排在最後', 2, 's-done', 'u1', ['l-bug'], 300],
  ['identifier 用 sequence 產生，不得用 MAX(number)+1', 1, 's-done', 'u3', ['l-infra'], 340],
  ['深色色票的對比度過 WCAG AA', 3, 's-todo', 'u6', ['l-design'], 380],
  ['多選後批次改狀態', 2, 's-todo', 'u5', ['l-feature'], 420],
  ['issue detail 的 activity feed 與 comment 交錯排列', 3, 's-backlog', null, ['l-feature'], 500],
  ['把 archived issue 從預設清單濾掉', 3, 's-todo', 'u4', ['l-bug'], 560],
  ['pg_dump 備份腳本與 30 天保留', 4, 's-backlog', 'u2', ['l-infra'], 640],
  ['relation 出現循環時在 UI 顯示警告', 4, 's-backlog', null, ['l-feature'], 700],
  ['Esc 應該逐層關閉，不要一次關到底', 2, 's-progress', 'u6', ['l-bug'], 760],
  ['指派選單要能指派給自己（快捷鍵 i）', 3, 's-backlog', null, ['l-feature'], 820],
  ['清單列的 hover 與 selected 狀態要能區分', 3, 's-done', 'u6', ['l-design'], 900],
  ['Drizzle schema 對上票 06 的 partial unique index', 2, 's-done', 'u3', ['l-infra'], 980],
  ['comment 的 markdown 渲染與 XSS 消毒', 1, 's-todo', 'u2', ['l-security'], 1050],
  ['清單虛擬捲動', 2, 's-backlog', 'u5', ['l-perf'], 1120],
  ['把 In Review 加進 workflow_states 的可行性評估', 0, 's-backlog', null, ['l-docs'], 1200],
  ['鍵盤快捷鍵說明面板（?）', 4, 's-backlog', 'u6', ['l-docs'], 1300],
  ['assignee 頭像 fallback 用縮寫色塊', 4, 's-done', 'u6', ['l-design'], 1400],
  ['issue_history 的事件型別對照表', 0, 's-backlog', null, ['l-docs'], 1500],
  ['docker compose 只留 api 與 postgres 兩個服務', 3, 's-done', 'u2', ['l-infra'], 1600],
  ['清單分組摺疊狀態要記在 localStorage', 4, 's-backlog', null, ['l-feature'], 1700],
  ['due_date 逾期的視覺提示', 3, 's-backlog', 'u4', ['l-design'], 1800],
  ['estimate 欄位的輸入介面', 4, 's-backlog', null, ['l-feature'], 1900],
  ['把 Linear 字樣從 repo 名稱換成 trackline', 2, 's-todo', 'u1', ['l-docs'], 2000],
  ['SSE 事件與 TanStack Query cache 的對接', 1, 's-progress', 'u5', ['l-infra'], 2100],
  ['未指派 issue 的批次分派流程', 4, 's-canceled', null, ['l-feature'], 2300],
  ['自訂 workflow state 的管理 UI', 0, 's-canceled', null, ['l-feature'], 2500],
  ['多團隊 / 多 prefix 支援', 0, 's-canceled', null, ['l-infra'], 2700],
  ['issue 樣板功能', 0, 's-backlog', null, ['l-feature'], 2900],
  ['清單列的右鍵選單', 4, 's-backlog', null, ['l-design'], 3100],
  ['Zod schema 放在 API 邊界做驗證', 2, 's-done', 'u3', ['l-security'], 3300],
  ['better-auth 的 session 輪替設定', 2, 's-todo', 'u2', ['l-security'], 3500],
]

export const seedIssues: Issue[] = rows.map(
  ([title, priority, stateId, assigneeId, labelIds, ago], i) => ({
    id: `i${i + 1}`,
    number: i + 1,
    title,
    description:
      '這是原型的假描述。真實資料會從 API 取得；此處只是為了讓 detail panel 有東西可看，並確認排版在長短文字下都成立。',
    priority,
    stateId,
    assigneeId,
    labelIds,
    createdAt: mins(ago + 4000),
    updatedAt: mins(ago),
  }),
)
