# 01 - Linear 核心資料模型與狀態機調研

Type: research
Status: resolved
Blocked by: —

## Question

Linear 的 Issue 到底由哪些欄位與關聯構成？具體要查清楚：

- Issue 的核心欄位（identifier 編號規則、title、description、priority 的級距與語義、estimate、dueDate、createdAt/updatedAt/completedAt/canceledAt 等時間戳）
- 狀態的模型：Linear 的 workflow state 是「有 type 的可自訂狀態」（backlog/unstarted/started/completed/canceled），而不是固定五個。這個 type ↔ state 兩層結構的實際語義是什麼？
- sub-issue 的父子關係，以及 blocks / blocked-by / relates-to / duplicate 這幾種 relation 各自的語義與方向性
- Label 的模型（是否有 label group、是否互斥）
- 指派：assignee 單人還是多人？subscriber / creator 的角色差別？
- 留言與 activity feed 的關係：狀態變更也進 feed 嗎？

來源優先序：Linear 官方 GraphQL API schema 與 docs（一手），其次官方 changelog / 說明文件。避免二手部落格。

產出寫到 `.scratch/linear-local/research/01-linear-data-model.md`，並在本檔 `## Answer` 留下摘要與連結。

## Answer

完整調研結果：`/Users/carl/Dev/CMG/linear/.scratch/linear-local/research/01-linear-data-model.md`

一手來源為 Linear 官方 GraphQL SDK schema（`linear/linear` repo 的 `packages/sdk/src/schema.graphql`，51,004 行）、官方 docs，以及對真實 workspace 的唯讀 MCP 觀察。

摘要：Issue 的 `identifier` 是 `team.key + "-" + number` 的衍生值，`number` 只在單一 team 內唯一，搬團隊會重新配號並保留 `previousIdentifiers`。狀態是「使用者自訂的 WorkflowState 表 + 固定 type 列舉」兩層：讀取端有 triage / backlog / unstarted / started / completed / canceled / duplicate 七種，但建立端只允許五種，triage 與 duplicate 為系統保留。沒有 transition 白名單，`stateId` 可自由指派；所有副作用掛在 type 上——`startedAt` / `completedAt` / `canceledAt` 是狀態轉移的衍生欄位（`IssueUpdateInput` 根本沒有這些欄位），且跳過的類別不補寫時間戳（真實資料中有 completedAt 有值而 startedAt 為 null 的 issue）。狀態歷史建模成 span（`IssueStateSpan { stateId, startedAt, endedAt }`）而非事件流。

Relation 只有 4 種有向邊（`blocks` / `duplicate` / `related` / `similar`），「blocked by」不是儲存型別而是 `blocks` 的反向查詢；`duplicate` 有向不可逆且會把來源 issue 自動改成保留的 Duplicate 狀態。父子是單親鄰接串列（`parent` + `subIssueSortOrder`），與 relation 完全兩套機制。

Label 支援一層 group（`isGroup` / `parent`），同 group 內互斥，但互斥性只在伺服器端驗證、不在型別中；`team = null` 即 workspace 層 label。Assignee 是單人（`assignee: User`），creator / subscribers / delegate 各自獨立。Comments 與 IssueHistory 是兩張分開的資料表，UI 的 activity feed 是兩者交錯的視圖；狀態、標籤、指派、優先級、估點、父子與關係變更都進 history，描述變更只記 `descriptionUpdatedBy`。
