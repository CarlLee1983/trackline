# 05 - 技術棧與部署形態決策

Type: grilling
Status: resolved
Blocked by: 02, 04

## Question

鎖定技術棧。預設收斂方向（charting session 的建議，不是決定）：Next.js App Router + Postgres + Drizzle + TanStack Query，理由是鍵盤優先 UI 與樂觀更新在 React 生態最省力，且全 TS 的型別連貫性對後續 agent 實作最有價值。

要正面對決的問題：
- 這個預設對不對？替代方案（Remix/React Router 7、SvelteKit、Rails/Laravel + Hotwire、Go + React）各自的取捨是什麼？
- ORM 選 Drizzle 還是 Prisma？migration 怎麼跑？
- 認證用 Google OAuth（已定），實作靠哪個函式庫（Auth.js / better-auth / 自己接）？
- docker compose 的服務組成：app + postgres 兩個容器就夠？備份用 cron 容器還是 host crontab？
- 這台 VM 的規格下限是什麼？

輸出要具體到「package.json 的關鍵依賴清單 + compose 檔的服務結構」，因為終點是 schema 級規格。

## Answer

（使用者裁決 2026-08-21。charting 時的預設 Next.js 方向**被推翻**，理由見下。）

### 技術棧

| 層 | 選擇 | 理由 |
|---|---|---|
| 架構 | **前後端分離**：Vite + React 前端，Hono 後端 | 票 04 的 SSE 與全面樂觀更新要求對資料層完整掌控；Next.js Server Actions 與其 cache 語義會與 TanStack Query 的樂觀更新打架。分離後後端是普通長跑 Node 程序，SSE 是十行的事。代價是自己接路由與建置，但對 agent 切票反而更好切。 |
| 資料層 | **Drizzle + drizzle-kit** | 票 06 的 schema 用到 partial unique index、enum、sequence、jsonb 與 `CASE WHEN` 排序鍵；Prisma 對這類 Postgres 原生特性要靠 `Unsupported` 與手寫 migration 繞路，Drizzle 貼著 SQL 走，且型別直接由 schema 推導。 |
| 資料庫 | **Postgres 17** | |
| Client 狀態 | **TanStack Query** | 樂觀更新與 cache 失效的既有解。 |
| 認證 | **better-auth**，Google OAuth provider | Auth.js 設計重心在 Next.js；自己接則 state / PKCE / token 交換 / session 輪替全要自顧，安全敏感又無差異化價值。 |
| 路由（前端） | TanStack Router 或 React Router 7（實作時定，非邊界決策） | |
| 驗證 | Zod，於 API 邊界 | |
| 樣式 | Tailwind CSS + 自訂色票（見票 07） | |

**認證硬性要求**：登入必須限制在特定 Google Workspace 網域，否則任何 Google 帳號都能進內網工具。網域從環境變數讀取，缺少時啟動即失敗。

### 部署

**docker compose 兩個服務**：

- `api` — Hono 程序，同時服務前端建置後的靜態檔。10 人內網工具多開一個 nginx 只是多一個要維護的東西。
- `postgres` — 資料卷掛在 host。

**備份用 host crontab 跑 `pg_dump`**，不做成 cron 容器：備份要能在 app 掛掉時照跑，綁進 compose 反而降低可靠度。dump 檔落 host 磁碟，保留 30 天。

**VM 規格下限**：2 核 / 4 GB / 40 GB 磁碟。

**排除**：純 serverless 短連線的部署形態（與票 04 的 SSE 不相容）、k8s、多節點、高可用。

### 關鍵依賴清單（規格級）

`hono` · `@hono/node-server` · `drizzle-orm` · `drizzle-kit` · `pg` · `better-auth` · `zod` · `react` · `vite` · `@tanstack/react-query` · `tailwindcss` · `lucide-react` · `@fontsource/inter`
