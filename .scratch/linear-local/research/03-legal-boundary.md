# 抄 Linear 的法律界線（內部自用情境）

> **這不是法律意見。** 本文是工程決策用的操作性整理，由公開一手資料（法條原文、判決、授權條款、Linear 官方頁面）彙整而成。牽涉實際爭議或對外發佈時，請諮詢執業律師。

情境設定：台灣公司、內部自用的 issue tracker，不對外販售、不公開發佈、不對外行銷，外觀與互動參考 Linear。
調查日期：2026-08-20。

---

## 一句話結論

**「行為與外觀可以像，位元不能一樣，名字與商標不能碰。」** 功能、快捷鍵配置、狀態機、版面比例、深色調性都可以自行實作到很像；Linear 的 CSS／JS／圖示／字型檔／logo 一個位元都不要複製；產品名稱與品牌識別另起爐灶。

---

## 一、功能與互動模式：可仿效程度高（已驗證）

台灣《著作權法》第 10 條之 1 原文：「依本法取得之著作權，其保護僅及於該著作之表達，而不及於其所表達之思想、程序、製程、系統、**操作方法**、概念、原理、發現。」（[全國法規資料庫](https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=J0070017&flno=10-1)）

美國法上同一結論來自 *Lotus v. Borland*（1st Cir. 1995，最高法院 4:4 平手維持原判）：選單指令階層屬 17 U.S.C. §102(b) 的 "method of operation"，不受著作權保護——Borland 在 Quattro Pro 裡整套複製 Lotus 1-2-3 的指令選單階層仍被判不侵權。（[FindLaw 判決全文](https://caselaw.findlaw.com/court/us-1st-circuit/1118863.html)、[Wikipedia](https://en.wikipedia.org/wiki/Lotus_Dev._Corp._v._Borland_Int%27l,_Inc.)）

*Apple v. Microsoft*（9th Cir. 1994）進一步確立：GUI 不能以整體「look and feel」主張保護，法院會逐一拆解元素，多數元素因缺乏原創性或「表達方式唯一」而不受保護；只有具體的圖示美術（如垃圾桶、資料夾圖示）被認定侵權。（[Justia 35 F.3d 1435](https://law.justia.com/cases/federal/appellate-courts/F3/35/1435/605245/)）

**推論**：以下可以放心照做——
- 快捷鍵配置本身（`C` 建立、`E` 編輯、`Cmd+K` 開命令面板、`G` 開頭的 go-to 序列、vim 式 `J/K` 移動）
- 命令面板（Cmd+K）這個互動模式、模糊搜尋、最近使用排序
- 狀態機設計（Backlog / Todo / In Progress / In Review / Done / Canceled 這類流程與語意）
- Issue 識別碼格式概念（前綴-數字）、cycle / triage / sub-issue 等工作流程概念
- 「樂觀更新 + 本機快取 + 背景同步」這類架構做法

**要注意的邊界**：不受保護的是「操作方法」，不是「說明文字」。**Linear 說明文件、幫助中心、變更日誌的字句是受保護的表達**，不要整段抄進自家的 tooltip、空狀態文案、onboarding 文案。功能可抄，文案要自己寫。

---

## 二、視覺呈現：trade dress／商標界線

美國 trade dress（Lanham Act §43(a)）三要件：非功能性、具識別性（先天或後天 secondary meaning）、且被告的使用會**造成消費者混淆**。軟體 UI 的「look and feel」在實務上常因被認定為功能性而不受保護。（[WilmerHale：Protecting a Company's GUI](https://www.wilmerhale.com/en/insights/publications/protecting-a-companys-graphical-user-interface-may-6-2002)、[Justia trade dress 概說](https://www.justia.com/intellectual-property/trademarks/trade-dress/)）

台灣對應條文是《公平交易法》第 22 條：事業「**就其營業所提供之商品或服務**」不得以他人著名之表徵致混淆。（[全國法規資料庫](https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=J0150002&flno=22)）

**已驗證的關鍵點**：trade dress 與公平法第 22 條的成立前提都是「在市場上提供商品或服務，造成相關消費者混淆」。**內部自用工具不進入市場、沒有交易相對人、不存在被混淆的消費者**，這條路徑實質上關閉。

**可以做**：
- 深色為主的調性、低飽和藍作為 accent、灰階層級
- 三欄式版面（側欄 / 清單 / 詳情）、密集的清單列高、右側屬性面板
- 快速的 micro-interaction、150–200ms 的轉場、鍵盤驅動的 focus ring
- 自行設計或採用開源圖示集（見第四節）

**要避開**：
- 直接使用 Linear 的 logo、logomark、wordmark、favicon——Linear 官方品牌頁明文「graphics are proprietary」，禁止改作、禁止暗示背書或關聯、禁止併入產品名稱（[linear.app/brand](https://linear.app/brand)）
- 把 Linear 的品牌色 + logo + 字體 + 版面**整組**搬過來，做到看起來像 Linear 官方產品的程度
- 在任何對外可見處（截圖、簡報、招募文章、GitHub repo）呈現得像是 Linear 的官方或授權版本

---

## 三、字型：Inter 可以自架（已驗證）

驗證方式：`curl https://linear.app/` 原始 HTML，可見其自架 `https://static.linear.app/fonts/InterVariable.woff2?v=4.1`，CSS 變數以 Inter Variable 為主字型、`SF Pro Display` 與 `-apple-system` 為 fallback。

Inter 的授權：`Copyright (c) 2016 The Inter Project Authors`，採 **SIL Open Font License 1.1**（[rsms/inter LICENSE.txt](https://github.com/rsms/inter/blob/master/LICENSE.txt)）。授權允許自由使用、修改、再散布與嵌入軟體，條件是：不得單獨販售字型本身、散布時須附上版權聲明與授權全文、衍生版本須同樣以 OFL 散布。實測 LICENSE.txt 的版權行**未宣告任何 Reserved Font Name**，因此連改名衍生都不受 RFN 條款限制。

**可以做**：把 `InterVariable.woff2` 從 Inter 官方 repo 下載自架、以 `@font-face` 引用、隨內部應用散布；在專案裡放一份 `licenses/` 目錄保存 OFL 全文。

**要避開**：
- 從 `static.linear.app` 直接熱連結或下載他們的字型檔（那是他們的頻寬與資產；改從 [rsms/inter releases](https://github.com/rsms/inter) 或 npm `@fontsource-variable/inter` 取得，效果一樣）
- 自架 `SF Pro` / `SF Pro Display`（Apple 授權限於 Apple 平台的 UI 設計用途，不得自架散布）——**只在 fallback 字串裡寫 `-apple-system` / `system-ui`**，讓系統自己解析，這是安全做法
- 假設「Linear 用什麼字我用什麼字」都沒問題；每支字型要各自查授權

---

## 四、圖示與前端資產

Linear 的圖示集是專有資產，沒有公開授權。**推論**：不要從 DevTools 或 sprite sheet 撈他們的 SVG。

替代方案（授權已驗證）：
- **Lucide** — ISC 授權，商用免費，無需 UI 上署名（[lucide.dev/license](https://lucide.dev/license)、[LICENSE](https://github.com/lucide-icons/lucide/blob/main/LICENSE)）
- **Phosphor Icons** — MIT
- **Radix Icons** — MIT（*未在本次調查中直接驗證授權檔，使用前請自行確認*）

MIT／ISC 都不要求介面上顯示署名，但**授權文字必須保留在專案原始碼中**。

---

## 五、直接複製 CSS／前端資產 vs. 自行實作相似外觀

這是本題最重要的一條線，而且是**內部自用「不能」豁免**的一條。

- **自行實作相似外觀**：你寫的 CSS 是你自己的表達，即使視覺結果很像。落在第一、二節的安全區。
- **直接複製 CSS／JS／SVG／字型檔／圖片**：這是對他人著作的**重製**。著作財產權的侵害不以營利為要件，內部使用同樣構成重製行為；能否免責只能走《著作權法》第 65 條的合理使用四款判斷（利用之目的及性質、著作之性質、所利用之質量及其在整個著作所占之比例、對著作潛在市場與現在價值之影響——[全國法規資料庫](https://law.moj.gov.tw/LawClass/LawSingle.aspx?pcode=J0070017&flno=65)）。內部、非營利、不影響其市場，四款中有兩款有利，但「整包 stylesheet 搬過來」在質量比例這款上很難過關。**別賭。**

另有一條**契約**上的限制，比著作權更緊：Linear 的服務條款（[linear.app/terms](https://linear.app/terms)）§2.2 禁止使用者「modify, translate, copy or create derivative works based on the Service」、「reverse assemble, reverse compile, reverse engineer, decompile」以尋找底層程式碼與 API，以及 §2.2(g) 禁止「use or access the Service to build... products or services competitive to the Service」。

**這條的實務意義（推論）**：契約只拘束有帳號、同意條款的人。若公司或個人有 Linear 帳號，就要注意——
- 內部自用工具是否算 "competitive to the Service" 有解釋空間（不販售、不對外提供，難說是競品），但**開著登入後的 Linear 用 DevTools 抓樣式**這個動作，正面撞上 §2.2(b) 的反向工程條款。
- 安全做法：參考來源限於**公開可見的行銷網站、公開文件、第三方寫的設計分析文章、自己的記憶與截圖式印象**，而非登入後產品的原始碼。並且是「看了之後自己寫」，不是「看了之後貼上」。

---

## 六、產品命名與商標

《商標法》第 5 條：商標之使用須「**為行銷之目的**」，並足以使相關消費者認識其為商標。第 68 條的侵權態樣同樣建立在「於同一或類似商品或服務使用相同或近似商標，致相關消費者混淆誤認」之上。（[全國法規資料庫．商標法](https://law.moj.gov.tw/LawClass/LawAll.aspx?pcode=J0070001)）

**已驗證的推論**：內部自用工具的名稱**不是商標使用**——沒有行銷目的、沒有相關消費者、不在市場上流通。純粹內部的話，理論上叫什麼都不構成商標侵權。

但「純粹內部」是個會漂移的狀態。工具會被截圖進簡報、寫進招募貼文、放上 GitHub、哪天變成對外產品。**因此仍建議一開始就取一個乾淨的名字**，成本近乎零，省掉未來改名的連鎖成本。

**要避開的命名**：
- `Linear`、`Linear Lite`、`Linear Clone`、`Linear for <公司名>`、`OpenLinear`、`Lineary` 等含有或近似 Linear 的名稱
- 使用 Linear 的 logo 或其變形作為 app icon、favicon、Slack bot 頭像
- domain 或內部網址使用 `linear-*` 形式對外可見的字串

**安全的做法**：取一個與公司內部語彙有關的自有名稱；在 README 裡寫「UI 靈感來自 Linear」這種**指稱性使用**（nominative use）是可以的，指稱事實而非暗示關聯。反過來寫「Linear 相容」「Linear 官方版」則不行。

> **注意**：本次調查**未查證** Linear Orbit, Inc. 是否在台灣智慧財產局註冊「LINEAR」商標（第 9/42 類）。這屬於**假設**層級。由於上述建議是「無論如何都別用這個名字」，此假設不影響結論。
>
> 附帶一提，目前專案資料夾名稱就叫 `linear`（`/Users/carl/Dev/CMG/linear`）。純本機路徑無風險，但若這個 repo 之後要推上公開 GitHub，repo 名稱建議換掉。

---

## 七、「內部自用、不公開發佈」實際降低了什麼風險

| 風險類型 | 內部自用是否降低 | 理由 |
| --- | --- | --- |
| 商標侵權（商標法 §68） | **實質消除** | §5 要求「行銷之目的」，內部使用不構成商標使用 |
| 仿冒表徵 / 混淆（公平法 §22） | **實質消除** | 前提是「就其營業所提供之商品或服務」致消費者混淆 |
| Trade dress（美國法） | **實質消除** | 須證明 likelihood of consumer confusion，無消費者即無混淆 |
| 著作權：複製 CSS／JS／圖示／字型檔 | **只降低、不消除** | 重製權不以營利為要件；只能靠 §65 合理使用抗辯，且質量比例這款不利 |
| 契約：Linear ToS §2.2 | **不降低** | 契約拘束力來自同意，與是否對外販售無關 |
| 專利 | 低（未調查） | 未檢索 Linear 的專利組合；UI 專利在台灣多以設計專利呈現，內部自用仍屬實施，但實務上追訴可能性極低 |

**一句話**：內部自用把「品牌／商標／不公平競爭」這一整條線幾乎清空，但**完全不碰觸「不要複製檔案」與「不要違反你簽過的 ToS」這兩條**。

---

## 八、可操作清單

### ✅ 安全做

1. 抄互動模式：快捷鍵配置、Cmd+K 命令面板、狀態機、triage/cycle 流程概念、issue 識別碼格式
2. 抄視覺**方向**：深色調性、低飽和藍 accent、三欄版面、密集清單、快速轉場——但每一行 CSS 自己寫
3. 自架 Inter（從 rsms/inter 或 fontsource 取得），專案內保留 OFL 授權全文
4. 用 Lucide / Phosphor 等 MIT/ISC 圖示集，保留授權檔
5. fallback 字串寫 `-apple-system` / `system-ui`，不自架任何 Apple 字型
6. 產品取自有名稱、自有 logo、自有 favicon
7. README 寫「UI 靈感來自 Linear」的指稱性說明
8. 說明文字、tooltip、空狀態文案、錯誤訊息全部自己寫
9. 參考來源限於公開行銷站、公開文件、第三方設計分析文章

### ❌ 要避開

1. **複製任何 Linear 的檔案位元**——CSS、JS bundle、SVG 圖示、字型檔、圖片、Lottie 動畫。「自己寫得很像」與「複製過來」在法律上是完全不同的兩件事
2. **對登入後的 Linear 產品做反向工程取樣式**（DevTools 撈 CSS、抓 sprite、拆 bundle）——同時撞著作權與 ToS §2.2(b)
3. **在名稱、logo、favicon、domain 上碰 Linear 的品牌識別**——包括近似名稱與 logo 變形
4. 整段抄 Linear 的文案／說明文件字句
5. 從 `static.linear.app` 熱連結或下載其字型／資產（即使該字型本身是 OFL）
6. 把工具或其截圖對外發佈時，維持「像 Linear 官方產品」的整體品牌印象
7. 假設「反正內部自用」可以豁免複製行為——它不行

### ⚠️ 狀態改變時要重新評估

工具若哪天要（a）對外販售、（b）開源上公開 GitHub、（c）提供給客戶或外部團隊使用，第七節那張表的前三列全部失效，屆時需要重新檢視命名、視覺整體印象與所有第三方資產授權。

---

## 附：資料等級標註

**已驗證**（讀過一手原文）：著作權法 §10-1 / §65 條文；商標法 §5 / §68 條文；公平交易法 §22 條文；Inter 的 OFL 1.1 授權全文與無 Reserved Font Name；linear.app 自架 InterVariable.woff2；linear.app/terms §2.2 條款文字；linear.app/brand 的資產使用限制；Lucide 的 ISC 授權。

**推論**（由已驗證資料推導）：內部自用不構成商標使用；trade dress 三要件在無消費者情境下不成立；Linear 圖示集無公開授權；自行實作相似 CSS 不構成重製；ToS §2.2(g) 「競品」認定對內部工具有解釋空間。

**假設**（未查證）：Linear 在台灣是否有註冊商標；Linear 的專利佈局；Radix Icons 的實際授權檔內容；Linear 產品端（app.linear.app）目前實際使用的字型與行銷站是否一致。
