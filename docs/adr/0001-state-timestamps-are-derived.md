# ADR 0001：狀態時間戳為衍生欄位，狀態歷史存為 span

- status: accepted
- date: 2026-08-21
- 來源：wayfinder 票 [06 - 核心 domain model 與 DB schema](../../.scratch/linear-local/issues/06-domain-model-and-schema.md)

## 脈絡

Trackline 需要回答兩類問題：「這張票何時開始／完成？」與「它在某狀態待了多久？」。
Linear 的做法（見 `.scratch/linear-local/research/01-linear-data-model.md`）是把
`startedAt` / `completedAt` / `canceledAt` 做成 API 不可寫的衍生欄位，由狀態 type 的
轉移自動落，並把狀態歷史建模成 span 而非純事件流。

替代方案是只存事件流，任何時間問題都即時 fold 計算。

## 決策

照抄 Linear：時間戳是衍生欄位，服務層在狀態轉移時於同一交易內寫入；同時維護
`issue_state_spans`，每張未封存 issue 恆有且僅有一條 `ended_at is null` 的 span
（以 partial unique index 強制）。跳過的狀態類別不補時間戳。

## 理由

1. 「時間戳與狀態不一致」這個 bug 類別在結構上不可能發生——沒有任何寫入路徑能單獨改時間戳。
2. 停留時長是直接相減，不必每次 fold 整條事件流；清單視圖要顯示「停滯 5 天」時這是熱路徑。
3. 事件流仍然保留（`issue_history`），span 是它的物化視圖而非替代品，稽核能力不受損。

## 代價

寫入路徑變重：一次狀態變更要動 `issues`、`issue_state_spans`、`issue_history` 三張表，
必須在同一交易內完成，且服務層要維持「首次進入該 type 才寫時間戳」的規則。

**Falsified if:** `issue_state_spans` 或 `issues` 的衍生時間戳欄位出現任何繞過服務層的
直接寫入路徑，或 partial unique index 被移除——屆時此決策提供的不變式即失效。
相關檔案：`.scratch/linear-local/issues/06-domain-model-and-schema.md`
