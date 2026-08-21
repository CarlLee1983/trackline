# 11 - MCP agent 操作介面

Type: architecture decision
Status: resolved

## Question

Trackline 要讓 AI agent 能讀寫 issue，但不能多開一條繞過既有不變式、授權與稽核的路徑。MCP 該以什麼 transport 連接？agent 的身分、最小權限與 activity attribution 要怎麼保存？

## Answer

v1 建置 **stdio MCP adapter**，使用 `@modelcontextprotocol/sdk`。agent 在使用者本機啟動 `trackline-mcp`，透過 `TRACKLINE_API_URL` 與 `TRACKLINE_MCP_TOKEN` 呼叫既有 Hono API；不新增 compose 容器，也不開 public `/mcp` HTTP endpoint。

理由：stdio 是本機 agent 的最低風險 transport，憑證由環境提供，不必把 MCP server 變成 OAuth 2.1 protected resource。若未來需要遠端 Streamable HTTP，必須另做 ADR，完整處理 protected-resource metadata、audience 驗證、Origin 防護與短效 token；v1 token 不可直接升格為公開 HTTP credential。

MCP module 是一個深 module：外部 interface 只有語義化的 issue tools；內部處理 token 驗證、scope 篩選、Zod 驗證、REST/service 呼叫、錯誤保留與 agent attribution。它不直接存取 Postgres，也不把每條 REST route 薄薄地包成一個工具。

## Interface

- 唯讀：`search_issues`、`get_issue`、`get_workflow`（`issues:read`）
- 寫入：`create_issue`、`update_issue`、`transition_issue`、`archive_issue`、`unarchive_issue`（`issues:write`）
- 留言：`add_comment`（`comments:write`）
- resource：`trackline://workflow`；不提供任意 URI、prompt 或 token 管理工具

`update_issue` 與 `transition_issue` 必帶 `updatedAt`。`transition_issue` 只能呼叫 `IssueService.transitionState()`，不接受 span 或衍生時間戳輸入。封存工具必帶 `confirm: true` 並標記為 destructive。

## Identity and audit

每枚 token 綁定一位既有使用者，僅保存 prefix、hash、scope、到期／撤銷與最後使用時間；token 原文建立時只顯示一次。呼叫解析成 `ActorContext`，既有 service 以 owner user 作為 `author_id` / `actor_id`，並在 comment 與 history 的 `actor_context` 記錄 `kind: agent`、token ID 與 client name。這讓系統保留人類責任歸屬，也可辨識 agent 代操作。

## Rejected

- **直接讓 MCP server 寫 DB**：會複製狀態轉移與 history 的交易規則，破壞不變式的單一寫入路徑。
- **一條 tool 對一條 REST route**：介面龐大而淺，迫使 agent 了解 transport 細節，沒有增加能力。
- **v1 Streamable HTTP**：公開 HTTP transport 的 OAuth / Origin / audience 安全責任遠超本機 agent 的需求。
