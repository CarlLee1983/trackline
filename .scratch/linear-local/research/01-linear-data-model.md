# Linear 核心資料模型與狀態機（調研 01）

調研日期：2026-08-20
一手來源：
- Linear 官方 GraphQL SDK schema：`https://raw.githubusercontent.com/linear/linear/master/packages/sdk/src/schema.graphql`（本次抓取 51,004 行，以下引用皆逐字取自該檔）
- Linear 官方文件 <https://linear.app/docs>
- 真實 workspace 唯讀觀察（Linear MCP，workspace `coopercopilot`，團隊 Developer / 維運項目）

證據標記：**[已驗證]** = schema 或真實 API 回應直接證實；**[推論]** = 由多份一手來源合理推導；**[假設]** = 未能以唯讀方式證實，實作前需再確認。

---

## 1. Issue 核心欄位

以下欄位取自 `type Issue implements Node`（schema.graphql:16645 起）。**[已驗證]**

### 身分與編號

| 欄位 | 型別 | schema 原文語義 |
| --- | --- | --- |
| `id` | `ID!` | UUID v4；建立時可自帶（`IssueCreateInput.id`） |
| `number` | `Float!` | 「The issue's unique number, scoped to the issue's team」 |
| `identifier` | `String!` | 「Issue's human readable identifier (e.g. ENG-123)」 |
| `previousIdentifiers` | `[String!]!` | 「Previous identifiers of the issue if it has been moved between teams」 |
| `url` | `String!` | Issue 永久連結 |
| `branchName` | `String!` | 建議的 git 分支名 |

編號規則：`identifier = <team.key> + "-" + <number>`，`number` 的唯一性只在單一 team 內成立。**[已驗證]**（schema 對 `number` 的說明明寫「Together with the team key, this forms the issue's human-readable identifier」；真實資料中兩個團隊各自有 `DEV-38`、`OPS-2`。）

跨團隊搬移時會**重新配號**，舊 identifier 進 `previousIdentifiers` 並保持可搜尋與可轉址 —— 見 <https://linear.app/docs/editing-issues>：「When you move an issue to a new team, we generate a new issue ID and unique URL… Old URLs will still work and redirect」。**[已驗證]**

> 對本地版的意涵：`number` 必須是「per-team 的序號」而非全域自增；identifier 是衍生值，不該當主鍵。

### 內容欄位

- `title: String!`（schema：「the primary human-readable summary」）
- `description: String`（「in markdown format」，可為 null）
- `documentContent` / `descriptionState`：Linear 內部把描述存成 Prosemirror / YJS 協同編輯狀態，Markdown 只是投影。**[已驗證]**（`descriptionState: String`「The issue's description content as YJS state」）

### priority

`priority: Float!`，schema 逐字：「0 = No priority, 1 = Urgent, 2 = High, 3 = Medium, 4 = Low.」**[已驗證]**

要點：0 不是「最低」而是「未設定」；數字越小越急。另有 `priorityLabel: String!`（顯示字串）與 `prioritySortOrder: Float!`（排序時把 No priority 擺在正確位置用的獨立排序鍵）。真實 API 回傳形狀為 `{"value":0,"name":"No priority"}`。**[已驗證]**

### estimate

`estimate: Float`（可 null = 未估）。有趣的不對稱：`IssueCreateInput.estimate` / `IssueUpdateInput.estimate` 都是 `Int`，但讀出來是 `Float`。**[已驗證]**

估點的「刻度」不在 Issue 上，而在 team 設定：`Team.issueEstimationType: String!`「Must be one of "notUsed", "exponential", "fibonacci", "linear", "tShirt"」，另有 `issueEstimationAllowZero: Boolean!`、`issueEstimationExtended: Boolean!`、`defaultIssueEstimate: Float!`、`inheritIssueEstimation: Boolean!`。**[已驗證]**

各刻度實際值（<https://linear.app/docs/estimates>）**[已驗證]**：

| 刻度 | 基本值 | extended 追加 |
| --- | --- | --- |
| exponential | 1, 2, 4, 8, 16 | 32, 64 |
| fibonacci | 1, 2, 3, 5, 8 | 13, 21 |
| linear | 1, 2, 3, 4, 5 | 6, 7 |
| tShirt | XS, S, M, L, XL | XXL, XXXL |

T-shirt 只是 UI 標籤，底層仍存數字，換算採 Fibonacci。「允許 0」與「未估」是兩件事。**[已驗證]**

### 時間戳

`createdAt: DateTime!`、`updatedAt: DateTime!`、`archivedAt`、`dueDate: TimelessDate`（無時間的日期型別），以及一組**由狀態轉移驅動**的時間戳：

- `startedAt`：「The time at which the issue was moved into started state.」
- `completedAt`：「…moved into completed state.」
- `canceledAt`：「…moved into canceled state.」
- `triagedAt` / `startedTriageAt`、`snoozedUntilAt` / `snoozedBy`
- `addedToCycleAt` / `addedToProjectAt` / `addedToTeamAt`
- `autoArchivedAt` / `autoClosedAt`（自動清理流程寫入）
- SLA 四件組：`slaStartedAt` / `slaMediumRiskAt` / `slaHighRiskAt` / `slaBreachesAt` + `slaType`

**關鍵證據**：`IssueUpdateInput` **沒有** `startedAt` / `completedAt` / `canceledAt` 欄位（只有 `stateId`）；只有 `IssueCreateInput` 提供 `completedAt`，且註明「(e.g. if importing from another system). Must be a time in the past and after createdAt. Cannot be provided with an incompatible workflow state.」**[已驗證]**

→ 這些時間戳是**伺服器端從狀態轉移推導出來的衍生欄位**，不是可自由寫入的資料欄位；唯一的例外是匯入。**[已驗證]**

真實資料佐證：`DEV-35` 狀態 `Done`（type=completed），`completedAt` 有值但 `startedAt` 為 `null` —— 因為它從未進過 started 類別。也就是說**跳過 started 不會補寫 startedAt**。**[已驗證]**

回退（completed → started）時 `completedAt` 是清空、保留、還是保留舊值，唯讀觀察無法確認。**[假設]**：Linear 會清空該時間戳並在 `stateHistory` 留下新的 span。實作本地版時這是必須自行定義的規則。

### 其他關聯欄位

`team: Team!`（必填，「Every issue must belong to exactly one team」）、`state: WorkflowState!`、`assignee: User`、`creator: User`、`parent: Issue` / `children`、`labels` / `labelIds: [String!]!`、`subscribers`、`project` / `projectMilestone`、`cycle`、`relations` / `inverseRelations`、`comments`、`history`、`stateHistory`、`attachments`、`reactions` / `reactionData`、`sortOrder: Float!` / `subIssueSortOrder: Float`、`trashed: Boolean`、`delegate: User`（指派給 AI agent）、`botActor` / `externalUserCreator`。**[已驗證]**

排序用 `Float` 而非整數 index（`sortOrder`、`subIssueSortOrder`、`prioritySortOrder`、`WorkflowState.position`），是典型的 fractional indexing，插入時不必重寫整列。**[已驗證]**

---

## 2. 狀態模型：type ↔ state 兩層

### schema 事實

`type WorkflowState implements Node` 欄位：`id`、`name: String!`、`type: String!`、`color: String!`、`description: String`、`position: Float!`、`team: Team!`、`inheritedFrom: WorkflowState`。**[已驗證]**

`type` 的 schema 註解逐字：「The type of the state. One of "triage", "backlog", "unstarted", "started", "completed", "canceled", "duplicate".」——共 **7 種**。**[已驗證]**

但 `WorkflowStateCreateInput.type` 的註解只允許 **5 種**：「Valid values: backlog, unstarted, started, completed, canceled. The type determines how the state is treated in workflow progression and reporting.」**[已驗證]**

→ `triage` 與 `duplicate` 是**系統保留類別**，使用者不能自建。**[推論，證據強]**：兩份 schema 註解的差集，加上文件明說 Duplicate「is a system-managed status that cannot be renamed or customized」、Triage「is an additional status category」（<https://linear.app/docs/configuring-workflows>）。

`position: Float!` 的語義：「States are displayed in ascending order of position within their type group.」也就是**排序只在同一 type 群組內有意義**。**[已驗證]**

### 兩層結構的實際語義

一層是使用者可命名的 **state**（可任意多個、可改名改色改排序），一層是固定的 **type**（類別），所有系統行為都掛在 type 上：

- 時間戳寫入：進入 `started` / `completed` / `canceled` 類別才寫 `startedAt` / `completedAt` / `canceledAt`。**[已驗證]**
- 類別順序固定：「Teams can reorder statuses within each status category, but the categories themselves stay in a fixed order.」**[已驗證]**
- 預設狀態只能落在 Backlog 或 Todo 類別：「hover over a different status in the Backlog or Todo categories and then select Make default」；schema 對應 `Team.defaultIssueState: WorkflowState`。**[已驗證]**
- 每個類別至少要留一個 state：「remove statuses (as long as at least one status exists in each category)」。**[已驗證]**
- 跨團隊搬移時靠 type 做對應：「Linear maps its status to the closest corresponding status in the destination team's workflow」（<https://linear.app/docs/editing-issues>）。**[已驗證]**

官方示範的多 state 對應（同一 doc）：

```
Backlog:   Icebox, Backlog
Unstarted: Todo
Started:   In Progress, In Review, Ready to Merge
Completed: Done
Canceled:  Canceled, Could not reproduce, Won't Fix
Duplicate: Duplicate（標記重複時自動套用）
```

### 真實 workspace 觀察 **[已驗證]**

`list_issue_statuses(team: "Developer")` 回傳：

| name | type |
| --- | --- |
| Backlog | backlog |
| Todo | unstarted |
| In Progress | started |
| Done | completed |
| Canceled | canceled |
| Duplicate | duplicate |

即預設 workspace 就已內建一個 `duplicate` 類別的 state，且該團隊未啟用 triage（沒有 triage 類別的 state）。

### 沒有「狀態機」的轉移限制

schema 裡沒有任何 transition 表或 allowed-transitions 結構；`IssueUpdateInput.stateId` 是自由指派。**[已驗證]**
→ Linear 的「狀態機」實際上是**平坦的狀態集合 + 由 type 驅動的副作用**，不是受限的有向圖。**[推論]**

### 狀態歷史

`Issue.stateHistory: IssueStateSpanConnection!`，元素為 `IssueStateSpan { id, stateId, state, startedAt, endedAt }`。**[已驗證]**——狀態歷史被建模成**時間區間（span）**，而非事件流；真實回應：

```json
"stateHistory":[{"state":{"name":"In Progress","type":"started"},"startedAt":"2026-08-19T02:21:12.544Z","endedAt":null}]
```

現行狀態的 span `endedAt` 為 null。**[已驗證]**

---

## 3. 父子關係與 relation

### 父子（sub-issue）

模型極簡：`Issue.parent: Issue` + `Issue.children` + `Issue.subIssueSortOrder: Float`。**[已驗證]**
→ 單一父節點，鄰接串列，樹狀而非圖。「一個 issue 有多個父」在型別上不可能。**[已驗證]**

- 巢狀深度：schema 無限制，官方文件也未載明上限。**[假設]** 本地版可自行設限（建議至少防迴圈）。
- 團隊約束：文件有兩處看似衝突 —— <https://linear.app/docs/parent-and-sub-issues> 說「Sub-issues inherit the parent issue's team, priority, and project」，而 <https://linear.app/docs/teams> 說「Sub-issues can be assigned to any team or member in the workspace, not just the parent issue's team」。**[推論]**：team 是**建立時的預設繼承值**，不是硬約束，之後可搬到別團隊。schema 對 `parent` 沒有任何同團隊限制，支持這個解讀。
- 建立時繼承 team / priority / project（在 active 狀態下還繼承 cycle），**不繼承 labels**。**[已驗證]**（同上 parent-and-sub-issues 文件）
- 團隊層級自動化：`Team.autoCloseParentIssues`（子全 done → 父自動 done）、`Team.autoCloseChildIssues`（父 done → 子自動 done），兩者都是 `Boolean` 且**預設關閉、可選**。**[已驗證]**（schema + 文件）

### relation

`type IssueRelation implements Node { issue: Issue!, relatedIssue: Issue!, type: String!, createdAt, updatedAt, archivedAt }`。**[已驗證]**

schema 對方向性寫得很清楚：**[已驗證]**
- `issue`：「The **source** issue whose relationship is being described. This is the issue from which the relation originates.」
- `relatedIssue`：「The **target** issue that the source issue is related to.」

`enum IssueRelationType { blocks, duplicate, related, similar }` —— 只有 **4 個列舉值**。**[已驗證]**

關鍵結論：**「blocked by」不是一種儲存型別**。它是 `blocks` 的反向邊，透過 `Issue.inverseRelations`（「Inverse relations associated with this issue」）取得。**[已驗證，並經真實 API 佐證]** —— `get_issue(includeRelations: true)` 的回應把關係整理成四個 bucket：

```json
"relations":{"blocks":[],"blockedBy":[],"relatedTo":[],"duplicateOf":null}
```

注意 `duplicateOf` 是**單值**（非陣列），其餘是陣列。**[已驗證]**

各型別語義：

| 型別 | 方向性 | 語義 |
| --- | --- | --- |
| `blocks` | 有向 | source 阻擋 target；target 端顯示為 blockedBy。文件：blocked by 顯示橘旗、blocks 顯示紅旗；「Once the blocking issue has been resolved, the relationship moves under Related」 |
| `related` | 無向（對稱） | 在描述或留言中引用另一張 issue 會**自動**建立 related 關係 |
| `duplicate` | 有向且不可逆 | 「You cannot mark issues the other way around」——只能站在重複的那張把自己標成某張的重複；同時**自動把該 issue 的狀態改成保留的 Duplicate 狀態** |
| `similar` | — | 在 enum 中，但公開文件未提及。schema 中相鄰的 `Issue.suggestions` / `incomingSuggestions` 標為 `[Internal] Product Intelligence suggestions`。**[推論]**：`similar` 是 AI 推薦的內部型別，不是使用者可建的關係 |

來源：<https://linear.app/docs/issue-relations>、schema `IssueRelationType` / `IssueRelationCreateInput`。

`IssueRelationCreateInput { issueId: String!, relatedIssueId: String!, type: IssueRelationType! }` —— 建立關係只需三個值，`issueId` 可傳 UUID 或 `LIN-123` 形式。**[已驗證]**

> `duplicate` 同時是 relation type **與** workflow state type，這是 Linear 刻意讓「重複」在報表裡成為一種可見的結案結果，而不只是一條連線。文件原文：「making duplicates visible as a distinct outcome in workflows and reporting, not just as a relationship between issues」。**[已驗證]**

---

## 4. Label 模型

`type IssueLabel implements Node`：`id`、`name: String!`、`color: String!`、`description`、`isGroup: Boolean!`、`parent: IssueLabel`、`children`、`team: Team`、`creator`、`inheritedFrom: IssueLabel`、`lastAppliedAt`、`retiredAt` / `retiredBy`。**[已驗證]**

四個要點：

1. **有 label group，且只有一層巢狀。** `isGroup: Boolean!` 的 schema 原文：「When true, this label acts as a container for child labels and **cannot be directly applied** to issues or projects. When false, the label can be directly applied.」文件：「one level of nesting」、每個 group 上限 250 個 label。**[已驗證]**
2. **同一 group 內的 label 互斥。** 文件原文：「Only one label from a given label group can be applied to an issue at a time.」（<https://linear.app/docs/labels>；project label 文件也複述「As with issue label groups, project label groups are mutually exclusive」）。**[已驗證]**
   注意：這個互斥性**沒有**編碼在 schema 型別裡（`labelIds: [String!]!` 是平坦陣列），是伺服器端驗證。**[已驗證]**
3. **workspace 層 vs team 層。** `team: Team` 可為 null：「If null, the label is a workspace-level label available to all teams in the workspace.」而 `organization` 欄位已被 deprecated，理由逐字：「Workspace labels are identified by their team being null.」**[已驗證]** 建立時 `IssueLabelCreateInput.teamId` 不給 = workspace label。**[已驗證]**
4. **繼承與退役。** 子團隊透過 `inheritedFrom` 繼承母團隊 label；`retiredAt` / `retiredBy` 讓 label 可以「停用但不刪除」（保留歷史），`retiredAt: null` 可復原。**[已驗證]**

真實 workspace 目前只有三個 workspace 層平坦 label（Bug / Feature / Improvement），沒有 group。**[已驗證]**

一張 issue 可掛的 label 總數沒有文件化上限。**[假設]**

---

## 5. 指派、建立者、訂閱者

**三種角色在 schema 裡是三個獨立欄位**，語義不重疊：**[已驗證]**

| 角色 | 欄位 | 基數 | 語義 |
| --- | --- | --- | --- |
| assignee | `assignee: User` | **0 或 1** | 「The user to whom the issue is assigned. Null if the issue is unassigned.」 |
| creator | `creator: User` | 0 或 1 | 「Null if the creator's account has been deleted **or if the issue was created by an integration or system process**」 |
| subscribers | `subscribers: UserConnection!` | 0..N | 通知對象 |
| delegate | `delegate: User` | 0 或 1 | 「The **agent user** that is delegated to work on this issue」——AI agent 專用，與 assignee 平行存在 |

**assignee 是單人，型別層面就不可能多人指派。**「多人負責」在 Linear 的作法是拆 sub-issue 或用 subscribers。**[已驗證]**

creator 的旁支欄位還有 `botActor: ActorBot`、`externalUserCreator: ExternalUser`、`asksRequester` / `asksExternalUserRequester`——也就是「誰建立的」在 Linear 有四種可能的來源型別，`creator` 只涵蓋內部真人。**[已驗證]**

自動訂閱規則（<https://linear.app/docs/notifications>）**[已驗證]**：建立者、被指派者、在描述或留言中被 @mention 的人自動成為訂閱者；也可手動訂閱／退訂（`Shift+S` / `Cmd+Shift+S`）。被 @ 在**留言**裡只訂閱該 thread，不訂閱整張 issue。

寫入介面：`IssueCreateInput.subscriberIds: [String!]` / `IssueUpdateInput.subscriberIds`——訂閱者是可直接覆寫的集合。**[已驗證]**

---

## 6. 留言與 activity feed 的關係

**兩者在資料層是完全分開的兩棵資料。** **[已驗證]**

- `Issue.comments: CommentConnection!`（`type Comment`）
- `Issue.history: IssueHistoryConnection!`（`type IssueHistory`）

### Comment

`type Comment` 重點欄位：`body: String!`（markdown）、`bodyData: String!`（Prosemirror）、`user: User`、`parent: Comment` / `parentId` / `children`、`quotedText: String`、`resolvedAt` / `resolvingUser` / `resolvingComment`、`editedAt`、`reactions` / `reactionData`、`url`、`threadSummary: JSONObject`、`botActor` / `externalUser` / `onBehalfOf`、`hideInLinear`。**[已驗證]**

推得的模型：**[已驗證]**
- 留言是**兩層 thread**（root + replies，靠 `parent` 自關聯）；文件確認可回覆成 thread。
- Thread 可被**標記已解決**（`resolvedAt` + `resolvingUser` + 觸發解決的 `resolvingComment`）。
- 支援**錨定在描述文字上的 inline comment**：`quotedText` 存被引用的片段；MCP 工具說明逐字：「Inline (anchored) comments carry a non-null `quotedText` set to the snippet of description text they reference.」
- Comment 是**多型父**的：同一個 `Comment` 型別可掛在 issue / project / initiative / document / projectUpdate / initiativeUpdate / post 上（`issueId` / `projectId` / `initiativeId` / …各自 nullable）。這對本地版是重要提示——留言表要嗎設計成多型，要嗎明確只做 issue。

### IssueHistory

`type IssueHistory` 是**逐欄位的變更紀錄**，欄位成對出現 `fromX` / `toX`：**[已驗證]**

`fromState`/`toState`（+ `fromStateId`/`toStateId`）、`fromAssignee`/`toAssignee`、`fromPriority`/`toPriority`、`fromEstimate`/`toEstimate`、`fromDueDate`/`toDueDate`、`fromParent`/`toParent`、`fromProject`/`toProject`、`fromProjectMilestone`/`toProjectMilestone`、`fromCycle`/`toCycle`、`fromTeam`/`toTeam`、`fromTitle`、`fromDelegate`/`toDelegate`、SLA 四組、`addedLabels`/`removedLabels`(+Ids)、`addedToReleases`/`removedFromReleases`、`relationChanges: [IssueRelationHistoryPayload!]`（`{identifier, type}`）、`attachment`/`attachmentId`、`archived: Boolean`、`autoArchived`/`autoClosed`、`toConvertedProject`、`actor` / `actorId` / `botActor` / `descriptionUpdatedBy`、`changes: JSONObject`（「[Internal] Serialized JSON representing changes for certain non-relational properties」）。

要點：
- **狀態變更確實會進 history**（`fromState`/`toState`），標籤增刪、指派、優先級、估點、父子、關係變更也都進。**[已驗證]**
- 一筆 `IssueHistory` 可同時包含**多個欄位的變更**（一次編輯 = 一筆 entry，多組 from/to 同時有值），不是「一個欄位一筆事件」。**[推論]**：所有 from/to 欄位都 nullable 且同屬一筆記錄，加上文件提到「group similar consecutive events」。
- 描述的變更**不存 diff 在 history 裡**，只記 `descriptionUpdatedBy`；描述版本另走 `documentContent` / description history（<https://linear.app/docs/editing-issues>：「Show description history」）。**[已驗證]**

### UI 上的 feed

UI 的「activity feed」是把 comments 與 history **交錯呈現**的視圖，不是一張獨立資料表。**[推論，證據強]**：官方 changelog <https://linear.app/changelog/2025-04-03-collapsed-issue-history> 說「group similar consecutive events and **collapse older activity between comment threads**」——只有兩者交錯在同一條時間軸上，才談得上「留言串之間的舊活動」。

另外 Linear 團隊設定裡有「toggle detailed issue history」開關（<https://linear.app/docs/teams> 團隊設定 General 段落），表示 history 的**顯示粒度**是 per-team 可調的；schema 未暴露對應欄位名。**[已驗證（存在）／假設（欄位名）]**

---

## 7. 對本地版設計的直接影響（摘要）

1. **狀態 = 使用者自訂的 state 表 + 固定 6~7 種 type 列舉**，所有副作用（時間戳、報表分類、跨團隊對應、預設狀態限制）掛在 type 上，不在 state 上。沒有 transition 白名單。
2. **`startedAt` / `completedAt` / `canceledAt` 是狀態轉移的衍生欄位**，不開放直接寫入（只有匯入例外）；且**跳過的類別不補寫時間戳**。狀態歷史用 span（`startedAt`/`endedAt`）而非事件流。
3. **relation 只存 4 種有向邊，`blocked by` 是 `blocks` 的反向查詢**；`duplicate` 有向不可逆且會連動改狀態。父子是單親鄰接串列，與 relation 是兩套機制。
4. **編號 per-team，identifier 是衍生值**；搬團隊要重新配號並保留 `previousIdentifiers`。
5. **assignee 單人**；creator / subscriber / delegate 各自獨立。
6. **label 支援一層 group，同 group 互斥（伺服器端驗證，不在型別裡）**；`team = null` 即 workspace label。
7. **comments 與 history 是兩張表**，UI feed 是交錯視圖；comment 支援兩層 thread、resolve、以 `quotedText` 錨定描述。
8. 排序全用 `Float`（fractional indexing），不用整數 index。

---

## 未解問題（需在 06 票決定或後續驗證）

- 狀態從 completed 回退到 started 時，`completedAt` 是清空還是保留？**[假設：清空]**
- sub-issue 巢狀深度上限？跨團隊 sub-issue 是否真的允許？（兩份官方文件說法不一致）
- 一張 issue 的 label 數量上限？
- `similar` relation 是否對外開放？（推論為內部 AI 用途）
- 「detailed issue history」開關對應的 schema 欄位名。
