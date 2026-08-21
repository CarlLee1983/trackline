# Trackline 鍵盤原型（票 08）

**丟棄式原型。** 目的只有一個：確認 Trackline 想要的鍵盤體感做不做得出來、感覺對不對。
沒有後端、沒有 API、沒有測試，全部是寫死在 `src/data/seed.ts` 的 40 筆假資料，
重新整理就回到初始狀態。

## 啟動

```bash
nvm use 22          # 或任何 Node 20+
npm install
npm run dev         # http://localhost:5173
```

建置檢查：

```bash
npm run build
```

## 鍵盤操作

| 鍵 | 行為 |
|---|---|
| `j` / `↓` | 下一列（跨分組連續移動） |
| `k` / `↑` | 上一列 |
| `Enter` | 開啟右側 detail panel |
| `Esc` | 逐層關閉：先清除多選，再關 detail |
| `s` | 狀態選單 |
| `a` | 指派選單 |
| `p` | 優先級選單 |
| `l` | 標籤選單（多選，選完按 `Esc` 關） |
| `x` | 選取／取消選取游標所在列 |
| `⌘K` / `Ctrl+K` | 命令面板 |
| `?` | 快捷鍵說明 |

有多選時，`s` / `a` / `p` / `l` 與命令面板的動作一律作用在整批；沒有多選時作用在游標那一列。

選單內：`↑` `↓`（或 `Ctrl+N` / `Ctrl+P`）移動、輸入即模糊篩選、`Enter` 套用、`Esc` 關閉。

## 命令面板

`⌘K` 打開，模糊搜尋以下命令：改狀態、改指派、改優先級、跳到某張 issue。
輸入任何文字時，清單第一列固定是「建立新 issue「<輸入內容>」」；
也可以按面板右下角的「建立新 issue」進入純標題輸入模式。
新 issue 建在 Todo、優先級 No priority。

## 樂觀更新的手感

所有變更立即反映在 UI（純本地 state），並刻意等 150ms 才「確認」（`src/lib/useIssues.ts`
的 `FAKE_LATENCY_MS`）：

- **變淡** = 已經改了、還沒確認
- **邊框閃一下** = 剛確認

## 與已定案決策的對應

- 票 06：狀態五種 type、優先級 0–4 且排序時 0 排最後（`src/lib/domain.tsx` 的
  `prioritySortKey`）、assignee 單人、label 平的、identifier 為 `CMG-<流水號>`
- 票 07：版面骨架照抄（sidebar + 清單 + detail panel），視覺語彙自己配；
  色票在 `src/index.css` 的 `@theme`，不使用 Linear 的紫藍主色
- 票 05：Vite + React + TypeScript + Tailwind + `lucide-react` + `@fontsource/inter`

## 資產來源

字體 `@fontsource/inter`（SIL OFL 1.1，npm 安裝、本地打包），圖示 `lucide-react`（ISC），
favicon 自畫（`public/favicon.svg`）。**沒有任何檔案取自 `static.linear.app`
或任何 Linear 網域。**
