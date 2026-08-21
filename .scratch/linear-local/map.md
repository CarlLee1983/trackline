# Map: 本地團隊版 Linear（Trackline）

Label: wayfinder:map
Status: **closed** — 抵達終點 2026-08-21，產物為 `spec.md`

## Destination

一份 schema 級的規格書 `spec.md`：涵蓋 domain model、DB schema、API 介面、畫面與鍵盤操作表，細到 `/to-spec` → `/to-tickets` 可以直接切出實作票。範圍是「自架、10 人以內單一團隊、資料落地」的 Linear-like issue tracker v1。

抵達終點時，這張 map 不產出任何產品程式碼（原型除外）。

## Notes

- 領域：內部工具 / issue tracking / 全端 web
- 每個 session 必用：`mattpocock-skills:grilling`、`mattpocock-skills:domain-modeling`；research 票用 `mattpocock-skills:research`；prototype 票用 `mattpocock-skills:prototype`
- 語言：繁體中文（台灣用語）
- 已鎖定的前提（charting session 決定，勿重開）：
  - 架構為**自架 server**（單機 Postgres + web app，團隊瀏覽器連），非 local-first 同步、非純單機
  - 使用者規模 10 人以內、單一團隊；不做 SSO、不做多 workspace；登入後權限全開
  - 認證為 **Google OAuth**，不自管密碼
  - 部署為 **docker compose 一鍵起** + Postgres 每日 dump 到本機磁碟，跑在內網 Linux VM；不做 k8s、不做高可用
  - v1 功能：Issue CRUD、狀態機（Backlog/Todo/In Progress/Done/Canceled）、指派、標籤、優先級、sub-issue 含 blocking、留言、清單視圖 + 看板視圖、Cmd+K 與 j/k 鍵盤操作
  - v1 搜尋只用 Postgres `ILIKE`，不碰 tsvector / pgvector
- 這個目錄目前不是 git repo，research 產出改寫在 `.scratch/linear-local/research/`，而非 `research/<name>` 分支

## Decisions so far

<!-- 一行一張已結票：足以判斷相關性，細節去票裡看 -->

- [01 - Linear 核心資料模型與狀態機調研](issues/01-linear-core-data-model-research.md) — 狀態是「自訂 WorkflowState 表 + 固定 type 列舉」兩層、無 transition 白名單，時間戳為狀態轉移的衍生欄位；relation 只有 4 種有向邊，父子是另一套單親鄰接串列。詳見 `research/01-linear-data-model.md`。
- [02 - 開源自架 issue tracker 現況調研](issues/02-selfhosted-alternatives-research.md) — 現成方案已評估：Plane 社群版是唯一全數滿足硬條件者，AGPL 不卡內部使用；但使用者裁決維持從零打造（見 Out of scope）。調研仍有殘值：Plane 用 6 個 app 承擔即時協作、附件、通知、搜尋、權限、OAuth、Webhook，這份清單就是自建規格不能漏掉的範圍。詳見 `research/02-selfhosted-alternatives.md`。
- [04 - 即時協作與樂觀更新策略](issues/04-realtime-and-optimistic-updates.md) — SSE 單向推播（事件只標示變髒實體，不夾帶 payload）+ 全面樂觀更新 + `updatedAt` 樂觀鎖拒絕衝突寫入；否決 WebSocket 與 polling。約束 05：部署形態需支援長期 SSE 連線。
- [03 - 抄 Linear 的法律界線調研](issues/03-legal-boundary-research.md) — 行為與外觀可以像，位元不能一樣，名字與商標不能碰；Inter (OFL) 與 Lucide/Phosphor 可自架，不得從 Linear 站上取用資產或拆其 bundle。詳見 `research/03-legal-boundary.md`。
- [06 - 核心 domain model 與 DB schema](issues/06-domain-model-and-schema.md) — 狀態做「workflow_states 表 + 五種 type 列舉」兩層但不開自訂 UI；時間戳為衍生欄位、歷史用 state span；relation 只做 blocks/related 且不擋循環；固定前綴 + sequence 編號、不建 team 表；只軟刪除；label 平的；優先級五級且 0 排最後；assignee 單人。完整 Postgres schema 在票內。
- [07 - UI 風格與抄襲界線](issues/07-visual-style-boundary.md) — 原則為「資訊架構與互動模式照抄，視覺語彙自己來」：版面骨架照抄、配色自製（不用 Linear 紫藍）、Inter + Lucide 自架、禁止取用任何 Linear 位元。產品定名 **Trackline**，repo 推上公開前需改名。
- [05 - 技術棧與部署形態決策](issues/05-stack-and-deployment.md) — 推翻 Next.js 預設，改前後端分離：Vite + React + TanStack Query / Hono / Postgres 17 / Drizzle / better-auth（限定 Google Workspace 網域）。compose 只兩個服務（api 兼服務靜態檔、postgres），備份用 host crontab 跑 pg_dump 保留 30 天。
- [09 - API 介面與資料存取設計](issues/09-api-and-data-access.md) — REST + `@hono/zod-openapi`（否決 tRPC／Hono RPC，因終點是可讀的規格書）；全走 `{ok, data, meta}` / `{ok, error:{code,message}}` 信封，`STALE_WRITE` 對應樂觀鎖衝突；單一 `GET /api/issues` + cursor 分頁，看板打五次；只有帶不變式的狀態轉移包成 service，讀取直接用 Drizzle。
- [08 - 鍵盤優先清單視圖原型](issues/08-keyboard-first-prototype.md) — 體感確認可行，原型在 `prototype/`。定案鍵盤操作表（j/k 跨分組連續移動、Esc 逐層關閉、s/a/p/l 選單、x 多選、⌘K 命令面板）、有多選即隱式批次作用、樂觀更新以「變淡＝未確認／邊框閃＝已確認」呈現。
- [10 - 彙整規格書 spec.md](issues/10-assemble-spec.md) — 終點產物 `spec.md` 已產出，本 map 關閉。

## Not yet specified

- **通知機制**：站內 inbox / email / Slack 三選一或都不做。等 domain model 定了才知道有哪些事件可通知。
- **備份與還原**：每日 dump 已定，但「還原演練怎麼做、RPO 能接受多久」還沒銳利到能開票。
- **搜尋升級路徑**：v1 用 ILIKE，什麼條件下該升 tsvector，門檻未定。
- **權限模型**：稽核已由 06 的 `issue_history` 解決，但「誰能改／刪別人的 issue」本身仍是登入即全開，是否要加限制未定。
- **`duplicate` 與 `similar` 關聯**：06 決定 v1 不做。`duplicate` 需要「自動改狀態」的副作用設計，`similar` 需要向量相似度，兩者都要等 v1 跑過才知道值不值得。
- **配色色票的實際值**：08 原型的 `src/index.css` 已有一組可用色票，正式版是否沿用未定。
- **seed / demo 資料**：規格要不要規定初始資料，等 schema 定案。
- **專案改名時機**：03 指出目前資料夾叫 `linear`，推上公開 GitHub 前必須改名。名字本身由 07 決定，但「什麼時候改、repo 怎麼開」還沒銳利到能開票。

## Out of scope

- **Linear 舊資料匯入**（Q7 決定）：舊 issue 留在 Linear 唯讀存查。匯入會逼 v1 的資料模型做到與 Linear 等價，是最容易拖垮專案的路徑。
- **Cycle / Project / Roadmap / Triage / Git 整合 / 附件上傳 / 自訂 workflow / 多團隊 / SSO**（Q9 決定）：v1 範圍外。
- **local-first 同步引擎**（Q2 決定）：不付 CRDT / Electric / Zero 的複雜度代價。
- **k8s、高可用、多節點部署**（Q6 決定）。
- **採用或 fork 現成開源方案（Plane / Huly / Vikunja 等）**：02 調研建議先自架 Plane 試跑再決定，使用者於 2026-08-21 裁決不走這條路——重點是「打造」一個公司團隊版，從零自建的規格才是本 map 的終點。此決定若要翻案，是重畫終點，屬另一次 wayfinding。
- **實作本身**：這張 map 的終點是規格，不是可跑的產品。Google OAuth client 註冊、docker compose 檔撰寫等執行工作，屬於 `/implement` 階段。
