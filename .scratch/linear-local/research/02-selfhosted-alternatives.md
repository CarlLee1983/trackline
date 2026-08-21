# 02 — 開源自架 issue tracker 現況調研

調查日期：2026-08-20（Asia/Taipei）
前提（已鎖定）：自架單機、10 人以內單一團隊、資料落地 + 客製、docker compose 一鍵起、內網 Linux VM、Google OAuth 登入。

標註規則：**[驗證]** = 直接來自一手來源（GitHub API / 官方 repo / 官方文件）；**[推論]** = 由驗證事實推導；**[假設]** = 未查證的判斷。

---

## 結論先講

**建議：不從零打造，也不要一開始就 fork —— 先原樣自架 Plane 社群版（AGPL-3.0）跑真實工作兩到四週，只有在客製清單真的撞牆時才 fork Plane。**

兩個最關鍵的理由：

1. **只有 Plane 同時滿足全部硬條件。** 官方 docker compose 自架、內建 Google OAuth（god mode 開關）、Power K 命令面板與 `g +` / `n + i` 的 Linear 式鍵盤流、2026-08-07 剛發 v1.4.1、主線今天仍在推 commit。其他候選各缺一塊：Huly 太重且母公司雲端服務已因缺資金收攤、Vikunja 不是 issue tracker、OpenProject 不是鍵盤優先、Focalboard 官方寫明無人維護、Tegon 2025 年已封存。
2. **從零打造要重寫的不是 issue CRUD，是它旁邊那一圈。** 即時協作編輯、附件與物件儲存、通知、全文搜尋、權限、OAuth、Webhook/API、匯入匯出——Plane 用 6 個 app（web / api / live / space / admin / proxy）承擔這些，從零做等於用數個人月換一套只服務 10 個人的工具。**[推論]**

AGPL 不構成阻礙：內部自用不散布，沒有散布義務；AGPL §13 只要求「透過網路使用該程式的使用者」能取得對應原始碼，內部同事即使用者，在內網放一份 source 連結就滿足，不需公開到網際網路。**[推論，非法律意見]**

---

## 逐一方案

### Plane — 推薦基線

| 項目 | 內容 |
| --- | --- |
| 授權 | AGPL-3.0（社群版）**[驗證]** |
| 技術棧 | TypeScript ~10.3 MB + Python ~3.9 MB（Next.js 前端 + Django API），pnpm + turbo monorepo **[驗證]** |
| 最新 release | v1.4.1，2026-08-07 **[驗證]** |
| 活躍度 | 56,301 stars、1,069 open issues、2026-08-20 仍有 push **[驗證]** |
| 自架 | root 有 `docker-compose.yml` 與 `setup.sh`；官方另提供 `curl https://prime.plane.so/install/ \| sh -` 安裝器。最低 2 核 / 4 GB RAM（生產建議 8 GB）**[驗證]** |
| Google OAuth | 支援。在 `/god-mode` 的 Authentication 頁填 client ID/secret，redirect URI 為 `https://<domain>/auth/google/callback` **[驗證]** |
| 鍵盤 | Power K 命令面板（Cmd/Ctrl+K）、`Cmd//` 開快捷鍵表、`n + i` 建 work item、`g + 符號` 跳清單 **[驗證]** |
| Fork 難度 | 中。monorepo 但 app 邊界清楚：`apps/{web,api,live,space,admin,proxy}`。repo 內含 `AGENTS.md` 與 `.claude/`，對 agent 輔助客製友善 **[驗證]** |

注意事項：

- **社群版功能只等同 Cloud 免費方案**，Pro 功能（work item types、epics、time tracking 等）在**閉源**的 Commercial Edition。**[驗證]** 若客製需求正好落在這些功能上，就得自己在 AGPL 版實作，不能靠上游。
- 已知 bug：CE 1.2.2 全新安裝時 `instance_configurations` 缺 `IS_GOOGLE_ENABLED` 一列，Google OAuth 開關切不動（issue #8679，2026-03 提報）。**[驗證]** 部署時要預期可能得手動塞資料庫一列。
- Fork 的長期成本：上游推進很快（一個月內多次 release），大幅改動資料模型後追 upstream 會痛。**[推論]**

來源：[GitHub repo](https://github.com/makeplane/plane)、[Docker Compose 自架](https://developers.plane.so/self-hosting/methods/docker-compose)、[版本差異](https://developers.plane.so/self-hosting/editions-and-versions)、[Google OAuth](https://developers.plane.so/self-hosting/govern/google-oauth)、[Power K](https://docs.plane.so/core-concepts/power-k)、[issue #8679](https://github.com/makeplane/plane/issues/8679)

### Huly — 授權最寬鬆，但風險最高

| 項目 | 內容 |
| --- | --- |
| 授權 | EPL-2.0（比 AGPL 寬鬆，客製後無 §13 疑慮）**[驗證]** |
| 技術棧 | TypeScript / Svelte，Node 22，Microsoft Rush monorepo，Webpack **[驗證]** |
| 最新 release | v0.7.426，2026-07-05；主線 2026-08-11 仍有 push **[驗證]** |
| 自架 | `hcengineering/huly-selfhost` 提供 compose + `setup.sh` + Nginx；最低 2 vCPU / 8 GB，建議 4 vCPU / 16 GB **[驗證]** |
| 服務數 | CockroachDB、Elasticsearch、Redpanda、MinIO、account / transactor / workspace / front，另有可選 Redis、MongoDB、mail、love（視訊）、print、export **[驗證]** |
| 登入 | 支援 OIDC 與 GitHub OAuth；OIDC 可接 Google **[驗證]** |
| 鍵盤 | Svelte 寫的 UI，被評為接近 Linear 的鍵盤操作手感 **[假設 — 僅二手評測，未實測]** |

**否決理由**：官方 repo README 首段明寫託管版 Huly「因缺乏資金」停止營運、7/20 關閉，要使用者盡快匯出資料。**[驗證]** 自架不受影響，但一個主要商業模式停擺的專案，加上 CockroachDB + Elasticsearch + Redpanda 這種給 10 人團隊用明顯過重的堆疊，以及 Rush + 自製 model framework 的 fork 學習曲線，都與「單機、10 人、要能自己改」的目標背道而馳。**[推論]**

來源：[platform repo README](https://github.com/hcengineering/platform)、[huly-selfhost](https://github.com/hcengineering/huly-selfhost)、[docs.huly.io 自架](https://docs.huly.io/getting-started/self-host/)

### Vikunja — 自架最輕，但不是 issue tracker

| 項目 | 內容 |
| --- | --- |
| 授權 | AGPL-3.0 **[驗證]** |
| 技術棧 | Go 後端（單一 binary）+ Vue 前端；SQLite / MySQL / Postgres **[驗證]** |
| 最新 release | v2.5.0，2026-08-04；2026-08-20 仍有 push **[驗證]** |
| 活躍度 | 5,109 stars **[驗證]** |
| 自架 | 最簡單的一個：一個 binary + 一個資料庫，compose 兩個 service **[推論]** |
| 登入 | 支援任意 OIDC provider（Google 可用）、LDAP、本地帳號 **[驗證]** |
| 鍵盤 | Ctrl+K 全域搜尋、Quick Add Magic（`*` 標籤 / `@` 指派 / `+` 專案 / `!` 優先度 / 自然語言日期）**[驗證]** |

**否決理由**：它自我定位是「the task manager you actually own」，不是團隊 issue tracker。沒有 cycle/sprint、estimate、triage 佇列、issue 關聯這些 Linear 的核心語彙。**[推論]** 要補到 Linear 的形狀，改動量已接近自建。輕量 Go 後端反而讓它是「從零打造」時值得參考的架構樣板。

來源：[go-vikunja/vikunja](https://github.com/go-vikunja/vikunja)、[設定選項](https://vikunja.io/docs/config-options/)、[Quick Add Magic](https://vikunja.io/help/quick-add-magic/)

### OpenProject — 成熟但方向不對

授權 GPL-3.0、Ruby on Rails、v17.7.2（2026-08-13）、15,896 stars、今天仍在推 commit。**[驗證]** 專案本身非常健康，但它是企業級 PM（甘特圖、工時、預算、會議紀錄），鍵盤只有 access key 與少量快捷鍵，不是命令面板式操作。**[驗證]** Rails 全端 fork 對本專案技術背景是額外負擔。**[假設]** 與「Linear 手感」的目標距離最遠。

來源：[opf/openproject](https://github.com/opf/openproject)、[鍵盤快捷鍵](https://www.openproject.org/docs/user-guide/keyboard-shortcuts-access-keys/)

### Focalboard — 直接淘汰

repo 未封存、2026-05-18 仍有 push，但 README 首段明寫「This repository is currently not maintained. If you're interested in becoming a maintainer please let us know.」，且獨立版與 Mattermost plugin 版（mattermost-plugin-boards）已分家。**[驗證]** 授權為 NOASSERTION（非標準 OSI 授權，Mattermost 自訂條款），對客製與再散布是額外不確定性。**[驗證]** 它是 Trello/Notion 的替代品，本來就不是 issue tracker。

來源：[mattermost/focalboard](https://github.com/mattermost/focalboard)

### 2025–2026 的新選項

- **Tegon**（RedPlanetHQ/tegon，AGPL-3.0，1.9k stars）：定位就是 AI-first Linear 替代品，但 **2025-06-13 被作者封存為唯讀**，最後更新 2025-03-30。**[驗證]** 淘汰。
- **Kaneo**（usekaneo/kaneo，**MIT**，8,396 stars，TypeScript + PostgreSQL，2024-12 建立，2026-08-20 仍在推）：唯一 MIT 授權的活躍候選，客製自由度最高，compose 只要 `POSTGRES_PASSWORD` + `AUTH_SECRET` 兩個變數，另有 MCP server。**[驗證]** 但文件未提及 OIDC / Google 登入，也沒有鍵盤快捷鍵的說明；專案年輕、功能深度遠不及 Plane。**[驗證]** 值得列為第二順位：如果最後決定「不 fork Plane 而是自建」，Kaneo 是比從空白 repo 開始更好的起點。**[推論]**
- **小型實驗專案**：Norn（Go，issue tracker for teams and AI agents）、Orbit（keyboard-first realtime task manager）、ItsAPlan、Kuayle（Go，issues/cycles/projects）、Forge（keyboard-driven, Linear-style primitives）——全部低於 100 stars，多為 2026 年新建。**[驗證]** 方向與本專案高度重疊，適合當設計參考，但拿來當 10 人團隊的生產基礎太早。**[推論]**

來源：[GitHub topic: linear-alternative](https://github.com/topics/linear-alternative)、[RedPlanetHQ/tegon](https://github.com/RedPlanetHQ/tegon)、[usekaneo/kaneo](https://github.com/usekaneo/kaneo)

---

## Fork vs. 從零打造

| 面向 | Fork Plane | 從零打造 |
| --- | --- | --- |
| 可用時間 | 當天可跑真實工作 | 數個人月才有可用版本 **[推論]** |
| 資料落地 | 立即達成（自己的 Postgres + MinIO） | 同樣達成 |
| 客製自由度 | 高，但受既有資料模型與上游節奏牽制 | 最高 |
| 追上游成本 | 改越深越痛；上游一個月數個 release **[驗證]** | 無 |
| 隱藏工作量 | 已內建：OAuth、即時協作、附件、通知、搜尋、權限、API | 全部要自己做 **[推論]** |
| 授權負擔 | AGPL：內部自用實質無負擔 **[推論]** | 無 |

決策訊號很明確：**「資料落地」fork 就能滿足，只有「客製」是 fork 的真實風險。** 而現在還沒有一份具體的客製清單——在清單存在之前，用「Plane 做不到」當作從零打造的理由，是假設而非事實。

**建議路徑**

1. 本週在內網 VM 用官方 compose 起 Plane CE，接 Google OAuth（預留處理 #8679 的時間）。
2. 讓團隊真的用它跑兩到四週，把每一次「這裡不對」記成一條客製需求。
3. 逐條判定能否用 Plane 現有的自訂欄位 / 視圖 / Webhook / API 達成。
4. 分歧點：若超過半數需求必須改 Plane 核心（尤其是資料模型或 Pro 才有的功能），再決定 fork Plane 或以 Kaneo（MIT）為骨架自建；否則就直接用，把省下的時間花在別處。

這個路徑的成本是最多四週，換到的是把「該不該自建」從假設變成可驗證的事實。**[推論]**

---

## 一句話對照表

| 方案 | 授權 | 最新版本 / 日期 | 單機 10 人適合度 | 判定 |
| --- | --- | --- | --- | --- |
| Plane | AGPL-3.0 | v1.4.1 / 2026-08-07 | 高（2C/4G 起） | **採用** |
| Kaneo | MIT | 持續推進（2026-08-20 push） | 高 | 備案 / 自建骨架 |
| Huly | EPL-2.0 | v0.7.426 / 2026-07-05 | 低（需 8–16 GB） | 否決（雲端收攤、堆疊過重） |
| Vikunja | AGPL-3.0 | v2.5.0 / 2026-08-04 | 高 | 否決（非 issue tracker） |
| OpenProject | GPL-3.0 | v17.7.2 / 2026-08-13 | 中 | 否決（非鍵盤優先） |
| Focalboard | NOASSERTION | 無人維護 | — | 淘汰 |
| Tegon | AGPL-3.0 | 2025-06 封存 | — | 淘汰 |
