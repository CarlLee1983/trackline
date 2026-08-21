# 03 - 抄 Linear 的法律界線調研

Type: research
Status: resolved
Blocked by: —

## Question

「抄 Linear」在法律上哪些部分安全、哪些不安全？調查對象是內部自用、不對外販售的情境（台灣/一般國際實務）：

- 功能與互動模式（鍵盤快捷鍵配置、Cmd+K、狀態機設計）的可仿效程度——功能本身通常不受著作權保護，但要確認邊界
- 視覺呈現：配色、版面、圖示、動畫。trade dress / 商標的界線在哪
- 字體授權：Linear 用的字體（Inter 系列）自架時的授權狀態
- 名稱與品牌：產品叫什麼會構成商標問題
- 直接複製 CSS / 前端資產 vs. 自行實作相似外觀的差別

不需要法律意見等級的嚴謹，需要的是「哪些動作明確安全、哪些要避開」的可操作清單。產出寫到 `.scratch/linear-local/research/03-legal-boundary.md`。

## Answer

**這不是法律意見。** 完整調研：`/Users/carl/Dev/CMG/linear/.scratch/linear-local/research/03-legal-boundary.md`

界線是「行為與外觀可以像，位元不能一樣，名字與商標不能碰」。功能、快捷鍵配置、Cmd+K、狀態機屬《著作權法》§10-1 的「操作方法」，不受保護（美國法上由 *Lotus v. Borland* 佐證）；視覺方向（深色調性、低飽和藍、三欄版面）自行實作即安全，*Apple v. Microsoft* 已否定整體「look and feel」保護。

「內部自用不公開發佈」實質消除了商標（§5 需「行銷之目的」）、公平法 §22 仿冒表徵、trade dress 三類風險——這些都以「市場上致消費者混淆」為前提。但它**不降低**兩件事：複製 CSS/JS/SVG/字型檔仍是重製（不以營利為要件，只能賭 §65 合理使用），以及 Linear ToS §2.2 的契約拘束力（禁止 copy/derivative works、禁止反向工程）。

字型安全：Linear 自架 InterVariable.woff2，Inter 採 SIL OFL 1.1 且無 Reserved Font Name，自行從 rsms/inter 取得自架完全合法；但別自架 SF Pro，fallback 只寫 `-apple-system`。圖示改用 Lucide（ISC）或 Phosphor（MIT）。

三條最重要的避開：不複製 Linear 的任何檔案位元；不對登入後的產品做 DevTools 取樣（同時撞著作權與 ToS）；名稱／logo／favicon／repo 名不碰 Linear 品牌識別（目前資料夾就叫 `linear`，推公開 repo 前要改名）。
