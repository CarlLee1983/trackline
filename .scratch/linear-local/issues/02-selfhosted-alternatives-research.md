# 02 - 開源自架 issue tracker 現況調研

Type: research
Status: resolved
Blocked by: —

## Question

從零打造之前，先確認「該不該從零」。調查目前可自架的 Linear-like / issue tracker 開源方案，至少涵蓋 Plane、Huly、Vikunja、Tracker（Zed 的）、Focalboard、OpenProject，以及任何 2025–2026 之間出現的新選項。

每個方案要回答：授權條款（AGPL 會不會卡住內部使用？）、技術棧、是否真的能 docker compose 一鍵起、鍵盤優先體感做到什麼程度、最近一次 release 的時間與專案活躍度、fork 客製的難度。

結論要能回答一個問題：**直接自架/fork 現成方案，跟從零打造，哪個更符合「資料落地 + 客製」的目的？** 如果答案是 fork，這張 map 之後的多數票都要重寫。

產出寫到 `.scratch/linear-local/research/02-selfhosted-alternatives.md`，並在本檔 `## Answer` 留下結論與建議。

## Answer

完整調研：`/Users/carl/Dev/CMG/linear/.scratch/linear-local/research/02-selfhosted-alternatives.md`

**不要從零打造，但也不要一開始就 fork——先原樣自架 Plane 社群版（AGPL-3.0）跑真實工作兩到四週，撞牆了再 fork。**

只有 Plane 同時滿足全部硬條件：官方 docker compose、內建 Google OAuth（god mode 設定）、Power K 命令面板與 `g +` / `n + i` 的 Linear 式鍵盤流、2026-08-07 剛發 v1.4.1、主線今天仍在推 commit、2 核 4 GB 就能跑。其他候選各缺一塊：Huly 母公司雲端已因缺資金於 7/20 關閉且堆疊需 8–16 GB（CockroachDB + Elasticsearch + Redpanda + MinIO）；Vikunja 是 task manager，沒有 cycle / estimate / triage；OpenProject 是企業 PM，鍵盤只有 access key；Focalboard README 明寫無人維護；Tegon 2025-06 已封存。

從零打造真正要重寫的不是 issue CRUD，而是即時協作、附件儲存、通知、搜尋、權限、OAuth、Webhook——Plane 用 6 個 app 承擔這些，自建等於用數個人月換一套只服務 10 人的工具。

AGPL 不卡內部使用：不散布就無散布義務，§13 只要求網路使用者能取得原始碼，內網放一份 source 連結即滿足。

真實風險只有一個：Plane 社群版功能僅等同 Cloud 免費方案，Pro 功能在閉源版。所以要先累積具體客製清單，再判斷是否 fork。若最後決定自建，MIT 授權、活躍的 Kaneo 比空白 repo 更適合當骨架。

已知踩雷點：Plane CE 全新安裝可能缺 `IS_GOOGLE_ENABLED` 設定列，Google OAuth 開關切不動（issue #8679）。
