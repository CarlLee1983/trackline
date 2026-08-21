# 06 - 核心 domain model 與 DB schema

Type: grilling
Status: resolved
Blocked by: 01

## Question

定義 v1 的 ubiquitous language 與資料表結構。必用 `mattpocock-skills:domain-modeling`。

要產出：
- 名詞表：Issue、WorkflowState、Label、User、Comment、IssueRelation… 每個詞的精確定義與邊界
- 每張表的欄位、型別、約束、索引
- 狀態機：v1 定死五狀態（Backlog/Todo/In Progress/Done/Canceled），還是照 Linear 做「可自訂狀態 + 狀態 type」兩層？這是本票最重要的一刀
- Issue 編號規則（`ENG-123` 這種 identifier 怎麼產、怎麼保證不重複、team prefix 從哪來——但 v1 只有一個團隊）
- sub-issue 與 blocking 關係怎麼存（同一張 relation 表還是分開？循環依賴要不要擋？）
- 軟刪除還是硬刪除
- 值得寫 ADR 的決策，就地寫進 `docs/adr/`

被 01 擋住：先看清楚 Linear 實際怎麼建模，再決定抄多少。

## Answer

（使用者裁決 2026-08-21。以 01 的 Linear 一手調研為對照，逐項決定抄或不抄。）

### 名詞表（ubiquitous language）

- **Issue**：工作的最小可指派單位。擁有全域唯一的 `number` 與衍生的 `identifier`。
- **WorkflowState**：Issue 可處於的狀態，是**資料列**而非列舉值。每一列帶一個固定的 `type`。
- **State type**：`backlog` / `unstarted` / `started` / `completed` / `canceled` 五者之一。所有副作用掛在 type 上，不掛在具體狀態上。（Linear 讀取端另有 `triage` / `duplicate` 兩個系統保留 type，v1 不做。）
- **Label**：平的分類標籤，與 Issue 多對多。無 group、無互斥。
- **IssueRelation**：Issue 之間的**有向**邊，v1 只有 `blocks` 與 `related`。
- **Parent / Sub-issue**：父子層級，**與 IssueRelation 是兩套完全獨立的機制**（照抄 Linear）。單親。
- **StateSpan**：Issue 停留在某狀態的一段區間 `{state_id, started_at, ended_at}`。用來回答「這張票在 In Progress 待了多久」。
- **IssueHistory**：Issue 的變更事件流，供 activity feed 與稽核使用。與 Comment 是兩張表，UI 上交錯呈現。

### 決策

1. **狀態機做兩層，但 v1 不開自訂 UI**（Q13c）。`workflow_states` 是真的資料表，種子資料為 Backlog / Todo / In Progress / Done / Canceled 五列。列舉寫死是資料庫層的決定，之後要改要 migration；兩層結構的成本只是多一張表，卻讓「以後想加 In Review」不必動 schema。
   - **不做 transition 白名單**，照抄 Linear：任何狀態可跳任何狀態。
2. **時間戳為衍生欄位，歷史存 span**（Q14a，**值得 ADR**）。`started_at` / `completed_at` / `canceled_at` 不接受 API 寫入，由狀態 type 的轉移在服務層自動落。跳過的類別不補時間戳（可以有 `completed_at` 有值而 `started_at` 為 null）。
   - span 而非只靠事件流：算停留時間是直接相減，不必每次 fold 整條事件流。
   - 衍生欄位讓「時間戳與狀態不一致」這個 bug 類別在結構上不可能發生。
3. **Relation v1 只做 `blocks` 與 `related`**（Q15）。「blocked by」不是儲存型別，是 `blocks` 的反向查詢。`duplicate` 與 `similar` 進霧（`similar` 需要向量相似度，明顯超出 v1）。
   - **不擋循環依賴**。Linear 也不擋；擋了要在寫入路徑跑圖遍歷，而 10 人團隊撞到的機率遠低於誤擋合理情境的機率。改為 UI 偵測到循環時顯示警告。
4. **編號：固定前綴 + 全域 sequence，不建 team 表**（Q17a）。`identifier` = 設定檔前綴 + `-` + `number`。`number` 用 Postgres sequence，**不得**用 `MAX(number)+1`（並發下會撞號）。多團隊已在 Out of scope，建一張永遠只有一列的表是為想像中的未來付出複雜度。
5. **只做軟刪除**（Q18a）。`archived_at` 時間戳，永不硬刪。稽核不另建機制——刪除就是一筆 `issue_history` 事件。
6. **Label 是平的**（Q19-1）。不做 group 互斥：Linear 的互斥只在伺服器端驗證、型別看不出來，是藏 bug 的地方；10 人團隊用命名慣例就夠。
7. **優先級抄 Linear 五級**（Q19-2）：`0` No priority / `1` Urgent / `2` High / `3` Medium / `4` Low。**排序時 `0` 排最後**——沒設優先級不等於最不重要，但也不該插隊。排序鍵用 `CASE WHEN priority = 0 THEN 5 ELSE priority END`。
8. **Assignee 單人**（Q19-3）。多人 assignee 的真實效果是沒有人負責。`creator` 與 `subscribers` 各自獨立。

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
  body        text not null,
  archived_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on comments (issue_id, created_at);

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

1. 寫入 `issues.state_id` 時，在同一交易內：關閉當前 span、開新 span、依新舊 state 的 `type` 更新衍生時間戳、寫一筆 `state_changed` history。
2. 衍生時間戳只在「首次進入該 type」時寫入；`started_at` 不因二度進入 `started` 而覆寫。
3. 每張未封存 issue 恆有且僅有一條 `ended_at is null` 的 span（已由 partial unique index 強制）。
4. 所有寫入帶 `updated_at` 樂觀鎖比對（見票 04）。
