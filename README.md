# Trackline

自架的公司團隊版 issue tracker。鍵盤優先、資料落在自己的機器上、依團隊流程客製；也提供受控的 MCP 介面，讓本機 AI agent 能在既有權限與稽核下操作 issue。

10 人以內單一團隊使用。功能參考 Linear，但不使用其任何資產——資訊架構與互動模式照抄，視覺語彙自己來（見 [規格書第 8 節](.scratch/linear-local/spec.md)）。

![清單視圖原型](.scratch/linear-local/prototype/docs/list-view.png)

## 現況

v1 已有可部署的 Hono + React 實作：Postgres migration／seed、Google Workspace OAuth、REST/OpenAPI、SSE、issue workflow、stdio MCP adapter，以及鍵盤優先的 list/detail UI。需求來源仍是 [規格書](.scratch/linear-local/spec.md)。

已交付的瀏覽器 UI 是 issue list/detail、建立 issue、狀態與優先級更新、⌘K 命令面板、鍵盤操作，以及繁體中文／英文切換。後端另提供 labels、relations、comments、history 與 scoped agent-token 的 REST 能力，供瀏覽器擴充與 MCP 共用。

目前沒有看板視圖、settings UI、完整 activity feed UI 或 OAuth 以外的 production 登入方式；不要把它們視為 v1 已完成項目。

## 技術棧

Vite + React 19 + TypeScript + TanStack Query / Hono + `@hono/zod-openapi` / Postgres 17 + Drizzle ORM / Google OAuth + signed cookie session（`jose`）。Docker Compose 以 `api`、`postgres` 與 production profile 的 Caddy 組成；備份由 host crontab 跑 `pg_dump`。

## v1 範圍

Issue 的建立／編輯／封存、狀態機、指派、標籤、優先級、sub-issue 與 blocking 關係、留言、history、清單／detail 視圖、⌘K 命令面板與鍵盤操作、Google OAuth 登入、繁中／英文 UI，以及供本機 AI agent 操作的 MCP stdio 介面。

不做：Cycle、Project、Roadmap、Triage、Git 整合、附件上傳、多團隊、SSO、資料匯入、全文檢索。

## 開發與部署

```bash
npm install
cp .env.example .env # 填入 Workspace/OAuth/DB 設定
npm run db:migrate && npm run db:seed
npm run dev          # http://localhost:3000
```

最簡單的公開部署：把 DNS 指到一台已安裝 Docker Compose 的 Linux 主機，複製 `.env.production.example` 為 `.env`、填入值後執行 `docker compose --profile production up --build -d --wait`。Caddy 會自動取得並續期 TLS 憑證；詳細前置條件與更新方式見 [operations guide](docs/operations.md)。鍵盤操作：`j`/`k` 移動、`Enter` 開啟、`x` 多選、`s` 改狀態、`⌘K` 命令面板、`?` 說明。

本機不需要 OAuth 憑證：以 `NODE_ENV=development` 與 `DEV_AUTH_EMAIL` 啟動，登入頁可使用「本機開發登入」或「Development sign in」。該入口在 production 結構性停用；詳見 [operations guide](docs/operations.md)。

### 驗證

```bash
npm run format:check
npm run lint
npm test
npm run test:e2e
```

`test:e2e` 會建立並清理隔離的 Docker Compose stack；不需要 OAuth 憑證。

## 架構與契約

`src/api/app.ts` 只負責組合相依項；各 `src/api/routes/*.ts` 是 HTTP adapter，負責驗證 request、取得 `ActorContext` 與序列化 response。跨表不變量、scope、audit attribution 與 SSE 失效事件都在 `IssueService` 的寫入操作內完成。純讀取投影留在對應 route module，避免為單一呼叫點建立薄 repository 層。

瀏覽器 UI 支援 `zh-TW` 與 `en`，先採用已儲存的選擇，否則依瀏覽器語系決定；選擇存於 `localStorage`。REST 與 MCP 不做 locale negotiation：呼叫端必須以穩定的 error `code` 判斷狀況，不能依賴人類可讀的 `message`。瀏覽器會把常見 code 映射為目前 UI 語言。

可讀的 REST 文件在 [`/openapi.json`](/openapi.json)；SSE 端點為 `GET /api/events`，事件只通知哪些 entity 已變髒，client 必須重抓對應 query。

## 專案結構

```
docs/adr/                        架構決策記錄
docs/operations.md               部署、開發登入、備份、MCP 與語言契約
docs/system-design.html          設計決策與取捨的閱讀版文件
.scratch/linear-local/
  map.md                         wayfinder map（已關閉）
  spec.md                        規格書 ← 主要產物
  issues/                        十一張決策票，每張含問題與答案
  research/                      三份調研：Linear 資料模型／現成方案／法律界線
  prototype/                     鍵盤體感原型（丟棄式）
```

規格是用 [wayfinder](https://github.com/mattpocock) 的方式產出的：先畫地圖標出未知，再一張票一張票把霧清掉。每個決策的理由都留在對應的票裡，不只是結論。

維護中的系統決策記錄見 [`docs/adr/`](docs/adr/)；文件不含 `graft/` 內的本機生成導覽檔。

## 授權

尚未決定。
