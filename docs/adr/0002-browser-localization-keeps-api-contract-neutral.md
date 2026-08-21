# ADR 0002：瀏覽器多語系不改變 API／MCP 契約

- status: accepted
- date: 2026-08-21

## 脈絡

Trackline 的瀏覽器 shell 需要繁體中文與英文。現有 REST 與 MCP 已對人類與 agent
暴露相同的 error envelope：`{ ok: false, error: { code, message } }`。若 API 依
`Accept-Language` 改變 message，所有 REST client、MCP adapter、快取與文件都必須理解
locale negotiation；對單一內網團隊而言，這是與目前需求不相稱的協定複雜度。

## 決策

語言選擇是 browser-only 的 presentation concern：

1. UI 支援 `zh-TW` 與 `en`，優先使用 `localStorage` 的 `trackline.locale`，否則採用瀏覽器語系。
2. REST 與 MCP 不接受或協商 locale；response shape 與 error `code` 維持不變。
3. 瀏覽器依已知 error `code` 顯示本地化訊息；不認識的 server message 原樣顯示，保留診斷價值。
4. 資料內容（issue title、comment、workflow state 名稱）屬使用者資料，不自動翻譯。

## 理由

- error `code` 是可供程式判讀的穩定契約，message 不是。
- 既有 MCP adapter 不需要改變 transport、token 或 tool schema。
- locale 偏好不影響同一帳號在另一台裝置或由 agent 呼叫 API 的語意。
- 實作只有一個小型 client module，沒有引入 i18n runtime 或 server-side state。

## 代價

- 直接呼叫 REST／MCP 目前仍取得既有 server message，而不是依 caller locale 翻譯。
- 新增 UI 文案必須同時補兩種 locale，並由 E2E 覆蓋切換路徑。
- 未來若對外提供多語 API，必須以獨立 ADR 定義 `Accept-Language`、fallback、快取的 `Vary` 行為，以及 MCP 的訊息策略。

**Falsified if:** REST 或 MCP 開始依 locale 改變可程式依賴的欄位、error `code`，或需要持久化跨裝置的帳號語言偏好；屆時 browser-only 的設計不再足夠。
