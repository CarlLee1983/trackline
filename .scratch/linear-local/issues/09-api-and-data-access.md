# 09 - API 介面與資料存取設計

Type: grilling
Status: resolved
Blocked by: 05, 06

## Question

定義 client 與 server 之間的契約：

- 形式選 tRPC、REST、GraphQL、還是 Next.js Server Actions？（04 的即時更新決策會影響：訂閱走哪條路）
- 每個 v1 操作的端點/procedure 簽名與輸入輸出型別
- 錯誤格式：依全域規則，一致的 envelope + success 判別欄位，錯誤訊息對使用者安全、細節進 log
- 輸入驗證在邊界用 Zod（或等價）
- 資料存取要不要 repository 介面包起來，以利測試替換
- 分頁/排序/篩選的參數形狀（清單視圖與看板視圖需求不同）

## Answer

（使用者裁決 2026-08-21。）

### 形式：REST + `@hono/zod-openapi`

否決 tRPC 與 Hono RPC：兩者把契約藏在 TS 型別裡，而本 map 的終點是一份要交給 agent 切票實作的規格書——可讀、可審、可 diff 的 OpenAPI 才是能寫進規格的東西。Zod schema 同時擔任執行期驗證與文件來源，不寫兩份。

SSE（票 04）**獨立於這層之外**：一條 `GET /events` 串流，事件只標示變髒實體，不夾帶 payload。

### 回應信封

一律走信封，含成功回應：

```ts
type Ok<T>  = { ok: true;  data: T; meta?: { nextCursor: string | null } }
type Err    = { ok: false; error: { code: ErrorCode; message: string } }
```

- `code` 機器可判別：`ISSUE_NOT_FOUND` · `STALE_WRITE` · `VALIDATION_FAILED` · `UNAUTHORIZED` · `FORBIDDEN` · `INTERNAL`
- `message` 是給使用者看的繁體中文，**不含內部細節**；stack trace 與 SQL 只進 log
- **`STALE_WRITE`** 對應票 04 的 `updated_at` 樂觀鎖衝突，是前端唯一需要特別處理的錯誤（提示重載）
- 分頁資訊在 `meta`，不混進 `data`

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

**單一 `GET /api/issues` 端點**，看板視圖就依狀態打五次。否決 `groupBy=state`：它讓回應型別分岔成兩種形狀，是把複雜度買進契約裡；而在 10 人的資料量下打五次毫無問題。

分頁用 **cursor**（`sort_order` + `id` 複合游標），不用 offset。`q` 走 Postgres `ILIKE`（v1 範圍，見 map Notes）。

### 資料存取分層

**只包有不變式的部分。**

- `IssueService.transitionState()` 等封裝票 06 列出的四條不變式（同交易關 span / 開 span / 落衍生時間戳 / 寫 history）。呼叫端**不得**直接對 `issues.state_id`、`issue_state_spans` 或衍生時間戳下 Drizzle 寫入。
- 單純讀取查詢直接用 Drizzle，不另包 repository——為對稱性而包是為抽象付錢卻沒買到東西。
- 輸入驗證用 Zod，在 API 邊界；服務層之間互信。
