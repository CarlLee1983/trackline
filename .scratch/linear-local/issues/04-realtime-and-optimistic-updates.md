# 04 - 即時協作與樂觀更新策略

Type: grilling
Status: resolved
Blocked by: 02

## Question

Linear 的體感核心是「按下去就變」。10 人團隊、自架單機的前提下，要付多少代價換這個體感？

要決定的是：
1. 多人同看一張 issue / 同一個清單時，別人的變更要不要即時反映？機制選 SSE、WebSocket、還是定期 polling / focus 時 refetch？
2. 樂觀更新做到哪一層——只做單張 issue 的欄位變更，還是清單重排、跨視圖的 cache 同步都做？
3. 衝突處理：兩人同時改同一欄位，last-write-wins 夠不夠？要不要版本號 / updatedAt 檢查？
4. 這個決定會反過來限制技術棧（05）——例如選 WebSocket 就要有長連線的 server，排除某些部署形態。

被 02 擋住是因為：如果結論是 fork 現成方案，這題就變成「那個方案怎麼做的、能不能改」。

## Answer

**SSE 單向推播 + `updatedAt` 樂觀鎖。**（使用者裁決 2026-08-21）

1. **即時機制：SSE**，不是 WebSocket、不是純 polling。server 端有變更時推播「哪些實體變髒」的輕量事件，client 收到後由資料層決定重抓哪些 query，不從事件夾帶完整 payload。
   - 否決 polling / focus-refetch：10 人團隊每天會遇到「兩人同時 triage 同一批票」，看到過期清單是日常而非邊緣情境。
   - 否決 WebSocket：雙向長連線的價值在協作游標與即時共同編輯，那是 Notion 的問題不是 Linear 的問題——Linear 的 description 本身也不是即時協作編輯。且 WebSocket 會限制部署形態，SSE 在自架單機下幾乎零成本。
2. **樂觀更新**：單張 issue 的欄位變更與清單重排都做樂觀更新，跨視圖的 cache 由資料層統一失效。
3. **衝突處理**：不是 last-write-wins。寫入帶 `updatedAt`，與 DB 現值不符則拒絕並回報衝突，由 UI 提示重載。
4. **對 05 的約束**：技術棧必須能長期保持 SSE 連線（排除純 serverless 短連線的部署形態），但不需要長連線 WebSocket 基礎設施。
