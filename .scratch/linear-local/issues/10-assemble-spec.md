# 10 - 彙整規格書 spec.md

Type: task
Status: resolved
Blocked by: 06, 07, 08, 09

## Question

把前面所有已結票的決策彙整成一份 `.scratch/linear-local/spec.md`，這是本 map 的終點產物。必須細到 `/to-spec` → `/to-tickets` 能直接切票：

- 目的與範圍（含明確的「不做什麼」）
- domain model 與名詞表（來自 06）
- DB schema 完整定義（來自 06）
- API 契約（來自 09）
- 畫面清單 + 每個畫面的鍵盤操作表（來自 08）
- 視覺與品牌原則（來自 07）
- 技術棧與部署（來自 05）
- 未解問題清單（把 map 上的 fog 帶過去）

完成後這張 map 關閉，工作轉入 `/grill-with-docs` 或直接 `/to-spec`。


## Answer

規格書已產出：`.scratch/linear-local/spec.md`，十節，涵蓋目的與範圍、技術棧與部署、domain model、完整 Postgres schema 與服務層不變式、API 契約與端點、即時／樂觀更新、畫面與鍵盤操作表、視覺與品牌界線、未解問題清單、決策來源索引。

本 map 抵達終點，關閉。後續交給 `/to-spec` 或 `/to-tickets`。
