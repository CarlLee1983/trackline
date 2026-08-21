# Trackline

自架的公司團隊版 issue tracker。鍵盤優先、資料落在自己的機器上、依團隊流程客製；也提供受控的 MCP 介面，讓本機 AI agent 能在既有權限與稽核下操作 issue。

10 人以內單一團隊使用。功能參考 Linear，但不使用其任何資產——資訊架構與互動模式照抄，視覺語彙自己來（見 [規格書第 8 節](.scratch/linear-local/spec.md)）。

![清單視圖原型](.scratch/linear-local/prototype/docs/list-view.png)

## 現況

**規格階段。尚無產品程式碼。**

規格已定稿：[`.scratch/linear-local/spec.md`](.scratch/linear-local/spec.md)，涵蓋 domain model、完整 Postgres schema、API 契約、技術棧與部署、畫面與鍵盤操作表。倉庫裡唯一能跑的東西是驗證鍵盤體感的丟棄式原型。

## 技術棧（規格）

Vite + React + TypeScript + TanStack Query + Tailwind CSS / Hono / Postgres 17 / Drizzle ORM / better-auth（Google OAuth）。docker compose 兩個服務，備份用 host crontab 跑 `pg_dump`。

## v1 範圍

Issue 的建立／編輯／封存、狀態機、指派、標籤、優先級、sub-issue 與 blocking 關係、留言、activity feed、清單與看板視圖、⌘K 命令面板與完整鍵盤操作、Google OAuth 登入，以及供本機 AI agent 操作的 MCP stdio 介面。

不做：Cycle、Project、Roadmap、Triage、Git 整合、附件上傳、多團隊、SSO、資料匯入、全文檢索。

## 跑原型

```bash
cd .scratch/linear-local/prototype
npm install
npm run dev          # http://localhost:5173
```

全部是寫死的假資料，沒有後端，重新整理就回到初始狀態。鍵盤操作：`j`/`k` 移動、`Enter` 開啟、`x` 多選、`s`/`a`/`p`/`l` 改欄位、`⌘K` 命令面板、`?` 說明。

## 專案結構

```
docs/adr/                        架構決策記錄
.scratch/linear-local/
  map.md                         wayfinder map（已關閉）
  spec.md                        規格書 ← 主要產物
  issues/                        十一張決策票，每張含問題與答案
  research/                      三份調研：Linear 資料模型／現成方案／法律界線
  prototype/                     鍵盤體感原型（丟棄式）
```

規格是用 [wayfinder](https://github.com/mattpocock) 的方式產出的：先畫地圖標出未知，再一張票一張票把霧清掉。每個決策的理由都留在對應的票裡，不只是結論。

## 授權

尚未決定。
