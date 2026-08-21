# 07 - UI 風格與抄襲界線

Type: grilling
Status: resolved
Blocked by: 03

## Question

在 03 給出的法律界線內，決定這個產品長什麼樣：

- 配色與明暗主題：照抄 Linear 的深色極簡，還是重新配一套？
- 字體：用哪套、授權清楚嗎？
- 版面骨架（左側 sidebar + 中央清單 + 右側 detail panel）要不要照抄？
- 圖示來源（Lucide / Radix Icons / 自畫）
- 產品叫什麼名字
- 決定一個可執行的原則，例如「互動模式與資訊架構照抄，視覺語彙自己來」，讓 08 的原型有明確依據

被 03 擋住：不知道界線就決定不了敢抄多少。

## Answer

（使用者裁決 2026-08-21，在票 03 的法律界線內。）

**原則：資訊架構與互動模式照抄，視覺語彙自己來。**

1. **版面骨架照抄**：左側 sidebar（視圖切換）+ 中央清單 + 右側 detail panel。這是此類工具的通用解，不是 Linear 的識別特徵，不構成 trade dress 疑慮。
2. **配色自己配一套**：深色底，但**不沿用 Linear 的紫藍主色**。需要一組自訂的語意色票（背景／表面／邊框／文字三階／主色／狀態色五種對應 state type）。
3. **字體 Inter**，SIL OFL 1.1 且無 Reserved Font Name，自 fontsource 或 rsms/inter 取得自架。**不得**從 `static.linear.app` 取用；不自架 SF Pro，fallback 只寫 `-apple-system`。
4. **圖示 Lucide**（ISC）。授權檔留在 repo 內。
5. **絕對禁止**：複製 Linear 的任何檔案位元（CSS / JS bundle / SVG / 字型檔 / 圖片）；對登入後的 Linear 產品做 DevTools 取樣式或拆 bundle（同時撞著作權與其 ToS §2.2(b)）。參考只限公開行銷站與第三方分析文。
6. **產品名稱：`Trackline`**。不碰 Linear 品牌識別（名稱／logo／favicon／repo 名）。
   - **待辦**：目前專案資料夾為 `/Users/carl/Dev/CMG/linear`，推上公開 GitHub 前必須改名為 `trackline`。此事屬實作階段，記在此供 `/implement` 時執行。
