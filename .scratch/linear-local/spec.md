# Trackline 規格書

公司內部團隊版 issue tracker。自架、資料落地、鍵盤優先。

- **版本**：v1 規格，2026-08-21 定稿
- **來源**：wayfinder map `.scratch/linear-local/map.md`，十一張決策票全數結案
- **下一步**：交給 `/to-spec` 或直接 `/to-tickets` 切實作票

---

## 1. 目的與範圍

### 目的

取代團隊目前使用的 Linear，達成兩件事：**資料落在自己的機器上**，以及**能依團隊流程客製**。10 人以內單一團隊使用。

現成開源方案（Plane、Huly、Vikunja、OpenProject 等）已評估，結論是 Plane 社群版技術上可行且 AGPL 不卡內部使用，但本專案選擇從零打造——重點在於「打造」一個屬於團隊的工具。詳見 `research/02-selfhosted-alternatives.md`。

### v1 範圍

Issue 的建立／編輯／封存、狀態機、指派、標籤、優先級、sub-issue 與 blocking 關係、留言、activity feed、清單視圖與看板視圖、⌘K 命令面板與完整鍵盤操作、Google OAuth 登入、以 `ILIKE` 實作的標題搜尋，以及供本機 AI agent 操作的 MCP stdio 介面。

### 明確不做

Cycle、Project、Roadmap、Triage、Git 整合、附件上傳、自訂 workflow UI、多團隊、SSO、Linear 舊資料匯入、local-first 同步、k8s／高可用、全文檢索（tsvector／pgvector）、`duplicate` 與 `similar` 關聯。

舊 issue 留在 Linear 唯讀存查。匯入會逼 v1 的資料模型做到與 Linear 等價，是最容易拖垮專案的路徑。

---

## 2. 技術棧與部署

| 層 | 選擇 |
|---|---|
| 架構 | 前後端分離 |
| 前端 | Vite + React + TypeScript + TanStack Query + Tailwind CSS |
| 後端 | Hono（Node），同時服務前端靜態檔 |
| 資料庫 | Postgres 17 |
| 資料層 | Drizzle ORM + drizzle-kit |
| 認證 | better-auth，Google OAuth provider |
| 驗證 | Zod，於 API 邊界 |
| API 契約 | REST + `@hono/zod-openapi` |
| Agent 介面 | MCP stdio adapter + `@modelcontextprotocol/sdk` |

**為何不是 Next.js**：SSE 與全面樂觀更新要求對資料層完整掌控，而 Server Actions 與其 cache 語義會與 TanStack Query 的樂觀更新打架。分離後後端是普通長跑 Node 程序，SSE 是十行的事。

**為何不是 Prisma**：本規格的 schema 用到 partial unique index、enum、sequence、jsonb 與 `CASE WHEN` 排序鍵，Prisma 對這些要靠 `Unsupported` 與手寫 migration 繞路。

**為何不是 tRPC／Hono RPC**：契約藏在 TS 型別裡，無法被審、被 diff、被寫進規格。

### 部署

docker compose **兩個服務**：`api`（Hono，兼服務靜態檔）與 `postgres`（資料卷掛 host）。

備份用 **host crontab** 跑 `pg_dump`，不做成 cron 容器——備份要能在 app 掛掉時照跑。dump 落 host 磁碟，保留 30 天。

VM 規格下限：2 核 / 4 GB / 40 GB。排除純 serverless 短連線形態（與 SSE 不相容）。

### 認證的硬性要求

登入必須限制在特定 Google Workspace 網域，網域從環境變數讀取，**缺少時啟動即失敗**。否則任何 Google 帳號都能進內網工具。不儲存密碼。

### MCP：本機 agent 介面

MCP 是 `api` 的**外部 adapter**，不是第二條資料寫入路徑。v1 只支援 **stdio**：agent 在使用者自己的機器上啟動 `trackline-mcp`，以 `TRACKLINE_API_URL` 和 `TRACKLINE_MCP_TOKEN` 連到既有 API。MCP 程序的 stdout 只輸出 MCP JSON-RPC，所有 log 一律走 stderr。

不新增 compose 容器，不開放 `/mcp` 網路端點。這保留兩容器部署，並避開 Streamable HTTP 必須處理的 OAuth protected-resource metadata、token audience 驗證與 Origin 防護。日後若要支援遠端 MCP，必須依 MCP OAuth 2.1 規範另立 ADR；不得把 v1 token 直接當成 HTTP bearer token 對外暴露。

每一枚 agent token 屬於一位既有使用者、可命名、可撤銷並有最小 scope。原文只在建立時顯示一次；資料庫只存 prefix 與雜湊。scope 初始只有 `issues:read`、`issues:write`、`comments:write`。MCP 呼叫在 API 邊界轉成 `ActorContext`，和瀏覽器 session 一樣進入既有 service；服務層不接受「MCP 特例」。

---

## 3. Domain model

### 名詞表

- **Issue**：工作的最小可指派單位。擁有全域唯一的 `number` 與衍生的 `identifier`。
- **WorkflowState**：Issue 可處於的狀態，是**資料列**而非列舉值。每列帶一個固定的 `type`。
- **State type**：`backlog` / `unstarted` / `started` / `completed` / `canceled`。**所有副作用掛在 type 上，不掛在具體狀態上。**
- **Label**：平的分類標籤，與 Issue 多對多。無 group、無互斥。
- **IssueRelation**：Issue 之間的**有向**邊，v1 只有 `blocks` 與 `related`。
- **Parent / Sub-issue**：父子層級，**與 IssueRelation 是兩套完全獨立的機制**。單親。
- **StateSpan**：Issue 停留在某狀態的一段區間。用來回答「這張票在 In Progress 待了多久」。
- **IssueHistory**：變更事件流，供 activity feed 與稽核使用。與 Comment 是兩張表，UI 上交錯呈現。

### 關鍵決策與理由

1. **狀態做兩層，但 v1 不開自訂 UI**。`workflow_states` 是真的資料表，種子資料為 Backlog / Todo / In Progress / Done / Canceled 五列。列舉寫死是資料庫層決定，改要 migration；兩層的成本只是多一張表，卻讓「以後想加 In Review」不必動 schema。**不做 transition 白名單**，任何狀態可跳任何狀態。
2. **時間戳為衍生欄位，歷史存 span**。見 `docs/adr/0001-state-timestamps-are-derived.md`。
3. **Relation 只做 `blocks` 與 `related`**。「blocked by」是 `blocks` 的反向查詢，不另存。**不擋循環依賴**——擋了要在寫入路徑跑圖遍歷，10 人團隊撞到的機率遠低於誤擋合理情境；改為 UI 偵測到循環時警告。
4. **編號：固定前綴 + Postgres sequence，不建 team 表**。`identifier` = 設定檔前綴 + `-` + `number`。**不得**用 `MAX(number)+1`，並發下會撞號。
5. **只做軟刪除**（`archived_at`），永不硬刪。稽核不另建機制——刪除就是一筆 history 事件。
6. **Label 是平的**。Linear 的 group 互斥只在伺服器端驗證、型別看不出來，是藏 bug 的地方。
7. **優先級五級**：`0` No priority / `1` Urgent / `2` High / `3` Medium / `4` Low。**排序時 `0` 排最後**：`CASE WHEN priority = 0 THEN 5 ELSE priority END`。
8. **Assignee 單人**。多人 assignee 的真實效果是沒有人負責。

---

## 4. 資料庫 schema

### Schema（Postgres）

```sql
-- 使用者：身分來自 Google OAuth，不儲存密碼
create table users (
  id            uuid primary key default gen_random_uuid(),
  google_sub    text not null unique,          -- Google 的 subject id，穩定不變
  email         text not null unique,
  name          text not null,
  avatar_url    text,
  deactivated_at timestamptz,                  -- 軟停用，保留其歷史紀錄
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create type state_type as enum ('backlog','unstarted','started','completed','canceled');

-- 狀態是資料列，不是列舉。所有副作用掛在 type 上
create table workflow_states (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  type       state_type not null,
  color      text not null,
  position   double precision not null,        -- 同 type 內的顯示順序
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on workflow_states (type, position);

create table labels (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  color      text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence issue_number_seq;

create table issues (
  id            uuid primary key default gen_random_uuid(),
  number        bigint not null unique default nextval('issue_number_seq'),
  title         text not null check (length(title) between 1 and 500),
  description   text not null default '',
  priority      smallint not null default 0 check (priority between 0 and 4),
  state_id      uuid not null references workflow_states(id),
  assignee_id   uuid references users(id),
  creator_id    uuid not null references users(id),
  parent_id     uuid references issues(id),    -- 單親鄰接串列，與 relation 是兩套機制
  sub_issue_sort_order double precision,       -- 在父票之下的排序
  sort_order    double precision not null,     -- 清單/看板內的排序
  estimate      smallint check (estimate >= 0),
  due_date      date,
  -- 以下三個為衍生欄位：由狀態 type 轉移落，API 不接受寫入
  started_at    timestamptz,
  completed_at  timestamptz,
  canceled_at   timestamptz,
  archived_at   timestamptz,                   -- 軟刪除
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index on issues (state_id) where archived_at is null;
create index on issues (assignee_id) where archived_at is null;
create index on issues (parent_id);
create index on issues (created_at desc);

create table issue_labels (
  issue_id uuid not null references issues(id) on delete cascade,
  label_id uuid not null references labels(id) on delete cascade,
  primary key (issue_id, label_id)
);
create index on issue_labels (label_id);

create type relation_type as enum ('blocks','related');

-- 有向邊。blocked-by 是 blocks 的反向查詢，不另存
create table issue_relations (
  id                uuid primary key default gen_random_uuid(),
  issue_id          uuid not null references issues(id) on delete cascade,
  related_issue_id  uuid not null references issues(id) on delete cascade,
  type              relation_type not null,
  created_at        timestamptz not null default now(),
  check (issue_id <> related_issue_id),
  unique (issue_id, related_issue_id, type)
);
create index on issue_relations (related_issue_id, type);

create table comments (
  id          uuid primary key default gen_random_uuid(),
  issue_id    uuid not null references issues(id) on delete cascade,
  author_id   uuid not null references users(id),
  actor_context jsonb not null default '{"kind":"user"}'::jsonb,
  body        text not null,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on comments (issue_id, created_at);

-- 本機 agent token：原文只顯示一次，資料庫不保存可重用 secret
create table agent_tokens (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users(id),
  name        text not null check (length(name) between 1 and 80),
  token_prefix text not null unique,
  token_hash  text not null,
  scopes      text[] not null check (
    cardinality(scopes) > 0
    and scopes <@ array['issues:read', 'issues:write', 'comments:write']::text[]
  ),
  expires_at  timestamptz,
  last_used_at timestamptz,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index on agent_tokens (user_id) where revoked_at is null;

-- 狀態停留區間。ended_at 為 null 表示目前所在狀態
create table issue_state_spans (
  id         uuid primary key default gen_random_uuid(),
  issue_id   uuid not null references issues(id) on delete cascade,
  state_id   uuid not null references workflow_states(id),
  started_at timestamptz not null,
  ended_at   timestamptz
);
create index on issue_state_spans (issue_id, started_at);
create unique index on issue_state_spans (issue_id) where ended_at is null;

create type history_event as enum (
  'created','state_changed','assignee_changed','priority_changed',
  'label_added','label_removed','parent_changed','relation_added',
  'relation_removed','estimate_changed','due_date_changed',
  'description_updated','archived','unarchived'
);

-- 事件流：activity feed 與稽核共用
create table issue_history (
  id         uuid primary key default gen_random_uuid(),
  issue_id   uuid not null references issues(id) on delete cascade,
  actor_id   uuid not null references users(id),
  actor_context jsonb not null default '{"kind":"user"}'::jsonb,
  event      history_event not null,
  from_value jsonb,
  to_value   jsonb,
  created_at timestamptz not null default now()
);
create index on issue_history (issue_id, created_at);

create table issue_subscribers (
  issue_id uuid not null references issues(id) on delete cascade,
  user_id  uuid not null references users(id) on delete cascade,
  primary key (issue_id, user_id)
);
```

### 服務層必須維持的不變式

1. 寫入 `issues.state_id` 時，在**同一交易內**：關閉當前 span、開新 span、依新舊 state 的 `type` 更新衍生時間戳、寫一筆 `state_changed` history。
2. 衍生時間戳只在「首次進入該 type」時寫入；`started_at` 不因二度進入 `started` 而覆寫。跳過的類別不補時間戳（可以有 `completed_at` 有值而 `started_at` 為 null）。
3. 每張未封存 issue 恆有且僅有一條 `ended_at is null` 的 span（已由 partial unique index 強制）。
4. 所有寫入帶 `updated_at` 樂觀鎖比對。

---

## 5. API 契約

### 回應信封

```ts
type Ok<T>  = { ok: true;  data: T; meta?: { nextCursor: string | null } }
type Err    = { ok: false; error: { code: ErrorCode; message: string } }
```

`code` 機器可判別：`ISSUE_NOT_FOUND` · `STALE_WRITE` · `VALIDATION_FAILED` · `UNAUTHORIZED` · `FORBIDDEN` · `INTERNAL`。`message` 是給使用者看的繁體中文，**不含內部細節**；stack trace 與 SQL 只進 log。分頁資訊在 `meta`，不混進 `data`。

**`STALE_WRITE`** 對應樂觀鎖衝突，是前端唯一需要特別處理的錯誤。

### 端點

```
GET    /api/issues              ?state_id&assignee_id&label_id&priority&parent_id&q&sort&cursor&limit
POST   /api/issues
GET    /api/issues/:id
PATCH  /api/issues/:id          （body 必帶 updated_at；不接受 started_at/completed_at/canceled_at）
POST   /api/issues/:id/archive
POST   /api/issues/:id/unarchive
GET    /api/issues/:id/history
POST   /api/issues/:id/labels        DELETE /api/issues/:id/labels/:labelId
POST   /api/issues/:id/relations     DELETE /api/relations/:id
GET    /api/issues/:id/comments      POST /api/issues/:id/comments
PATCH  /api/comments/:id             POST /api/comments/:id/archive
GET    /api/workflow-states
GET    /api/labels                   POST /api/labels    PATCH /api/labels/:id
GET    /api/users
GET    /api/me
GET    /api/events                   （SSE）
```

### 清單查詢

**單一 `GET /api/issues` 端點**，看板視圖依狀態打五次。否決 `groupBy=state`：它讓回應型別分岔成兩種形狀，是把複雜度買進契約裡；10 人的資料量下打五次毫無問題。

分頁用 **cursor**（`sort_order` + `id` 複合游標），不用 offset。`q` 走 `ILIKE`。

### 資料存取分層

只包**有不變式的部分**：`IssueService.transitionState()` 等封裝上述四條不變式，呼叫端不得直接對 `issues.state_id`、`issue_state_spans` 或衍生時間戳下 Drizzle 寫入。單純讀取查詢直接用 Drizzle——為對稱性而包是為抽象付錢卻沒買到東西。

### MCP agent 契約

MCP module 的 interface 刻意很小：它把 agent 的請求轉為既有 REST / service operation，不自行組 SQL、不重做授權，也不把 REST route 一對一映射成工具。每次呼叫都由 token 解出 `ActorContext`（`userId`、scope、`kind: 'agent'`、`tokenId`），傳進既有 service；每筆 comment 與 history 都寫入 `actor_context`，例如 `{ "kind": "agent", "tokenId": "…", "clientName": "Codex" }`。因此 activity feed 能同時回答「誰負責」與「是否由 agent 代為執行」。

| MCP tool | scope | 行為與限制 |
|---|---|---|
| `search_issues`、`get_issue`、`get_workflow` | `issues:read` | 回傳 agent 執行工作所需的 issue、狀態與游標資訊；不提供資料庫查詢能力。 |
| `create_issue` | `issues:write` | 走既有建立 service，建立 history。 |
| `update_issue` | `issues:write` | 僅可改標題、描述、優先級、指派人、截止日、父票與排序；必帶 `updatedAt`，保留 `STALE_WRITE`。 |
| `transition_issue` | `issues:write` | 只接受目標 `stateId` 與 `updatedAt`，必須呼叫 `IssueService.transitionState()`；衍生時間戳與 span 不可由 tool 輸入。 |
| `add_comment` | `comments:write` | 以 token 所屬使用者為 author，另寫 agent context。 |
| `archive_issue` / `unarchive_issue` | `issues:write` | 軟刪除而非硬刪除；工具描述標示為 destructive，輸入必帶 `confirm: true`。 |

工具輸入與回應沿用同一組 Zod schema／錯誤碼；`STALE_WRITE`、`FORBIDDEN`、`VALIDATION_FAILED` 不被轉成文字後吞掉。`tools/list` 只列出該 token scope 可用的工具，避免 client 以為自己有未被授權的操作。

MCP resources 只提供唯讀的 `trackline://workflow`（狀態與 label 快照）；不提供 prompts，也不實作任意 URI 讀檔。agent token 的建立、列出與撤銷只存在人類 UI，不透過 MCP 工具暴露。

---

## 6. 即時更新與樂觀更新

**SSE 單向推播**，一條 `GET /api/events` 串流。事件只標示**哪些實體變髒**，不夾帶完整 payload；client 收到後由資料層決定重抓哪些 query。

- 否決 polling／focus-refetch：10 人團隊每天會遇到「兩人同時 triage 同一批票」，看到過期清單是日常而非邊緣情境。
- 否決 WebSocket：雙向長連線的價值在協作游標與即時共同編輯，那是 Notion 的問題不是 Linear 的問題——Linear 的 description 本身也不是即時協作編輯。

**樂觀更新**：單張 issue 的欄位變更與清單重排都做，跨視圖 cache 由資料層統一失效。

**衝突處理**：不是 last-write-wins。寫入帶 `updated_at`，與 DB 現值不符則回 `STALE_WRITE`，UI 回滾該列並提示重載。

---

## 7. 畫面與鍵盤操作

### 畫面清單

| 畫面 | 內容 |
|---|---|
| 主視圖 | 左 sidebar（視圖切換）+ 中央 issue 清單 + 右側 detail panel（可開關） |
| 清單列 | identifier · 優先級圖示 · 狀態圖示 · 標題 · 標籤 · 指派人頭像 · 更新時間 |
| Detail panel | 標題、描述、狀態／指派／優先級／標籤、父子與 relation、留言、activity feed |
| 命令面板 | ⌘K 開啟，模糊搜尋 |
| 選單（狀態／指派／優先級／標籤） | 就地浮出，輸入即模糊篩選 |
| 快捷鍵說明 | `?` 開啟 |

### 鍵盤操作表

| 鍵 | 行為 |
|---|---|
| `j` / `↓` | 下一列——**跨分組連續移動**，不停在分組邊界 |
| `k` / `↑` | 上一列 |
| `Enter` | 開啟 detail panel |
| `Esc` | **逐層關閉**：先清除多選，再關 detail |
| `s` | 狀態選單 |
| `a` | 指派選單 |
| `p` | 優先級選單 |
| `l` | 標籤選單（多選，`Esc` 關閉） |
| `x` | 選取／取消選取游標所在列 |
| `⌘K` / `Ctrl+K` | 命令面板 |
| `?` | 快捷鍵說明 |

**批次作用規則**：有多選時 `s` / `a` / `p` / `l` 與命令面板動作一律作用在整批；無多選時作用在游標那一列。此隱式切換為刻意保留的設計。

**選單內**：`↑`/`↓`（或 `Ctrl+N`/`Ctrl+P`）移動、輸入即模糊篩選、`Enter` 套用、`Esc` 關閉。

**命令面板**：模糊搜尋「改狀態／改指派／改優先級／跳到某張 issue」；輸入文字時第一列固定為「建立新 issue『<輸入內容>』」。新 issue 預設建在 Todo、優先級 No priority。

**樂觀更新的視覺回饋**：變淡 = 未確認，邊框閃一下 = 已確認。寫入失敗時回滾該列並提示重載。

已驗證的原型在 `.scratch/linear-local/prototype/`。

---

## 8. 視覺與品牌

**原則：資訊架構與互動模式照抄，視覺語彙自己來。**

- **版面骨架照抄**（sidebar + 清單 + detail panel）：這是此類工具的通用解，不是 Linear 的識別特徵。
- **配色自己配一套**：深色底，**不沿用 Linear 的紫藍主色**。需要語意色票：背景／表面／邊框／文字三階／主色／五種 state type 對應色。
- **字體 Inter**（SIL OFL 1.1，無 Reserved Font Name），自 `@fontsource/inter` 或 rsms/inter 取得自架。不自架 SF Pro，fallback 只寫 `-apple-system`。
- **圖示 Lucide**（ISC）。授權檔留在 repo 內。
- **產品名稱 Trackline**。不碰 Linear 品牌識別。

### 絕對禁止

複製 Linear 的任何檔案位元（CSS / JS bundle / SVG / 字型檔 / 圖片）；對登入後的 Linear 產品做 DevTools 取樣式或拆 bundle（同時撞著作權與其 ToS §2.2(b) 反向工程條款）。參考只限公開行銷站與第三方分析文。詳見 `research/03-legal-boundary.md`（非法律意見）。

### 實作階段待辦

目前專案資料夾為 `/Users/carl/Dev/CMG/linear`，**推上公開 GitHub 前必須改名為 `trackline`**。

---

## 9. 未解問題

規格未涵蓋、留待 v1 跑過再決定：

- **通知機制**：站內 inbox / email / Slack 三選一或都不做。
- **備份還原演練**：每日 dump 已定，但還原流程與可接受的 RPO 未定。
- **搜尋升級門檻**：v1 用 `ILIKE`，什麼條件下該升 tsvector。
- **權限模型**：稽核已由 `issue_history` 解決，但「誰能改／刪別人的 issue」仍是登入即全開。
- **`duplicate` 與 `similar` 關聯**：`duplicate` 需要「自動改狀態」的副作用設計，`similar` 需要向量相似度。
- **Cycle / Project / Triage 的 schema 預留**：是否先留欄位或關聯。
- **配色色票的實際值**：原型的 `src/index.css` 已有一組，正式版是否沿用。
- **seed / demo 資料**：規格是否規定初始資料。

---

## 10. 決策來源

| 主題 | 票 |
|---|---|
| Linear 資料模型調研 | `issues/01-linear-core-data-model-research.md` |
| 現成方案評估 | `issues/02-selfhosted-alternatives-research.md` |
| 法律界線 | `issues/03-legal-boundary-research.md` |
| 即時協作與樂觀更新 | `issues/04-realtime-and-optimistic-updates.md` |
| 技術棧與部署 | `issues/05-stack-and-deployment.md` |
| Domain model 與 schema | `issues/06-domain-model-and-schema.md` |
| UI 風格與抄襲界線 | `issues/07-visual-style-boundary.md` |
| 鍵盤原型 | `issues/08-keyboard-first-prototype.md` |
| API 與資料存取 | `issues/09-api-and-data-access.md` |
| MCP agent 介面 | `issues/11-mcp-agent-interface.md` |

ADR：`docs/adr/0001-state-timestamps-are-derived.md`
