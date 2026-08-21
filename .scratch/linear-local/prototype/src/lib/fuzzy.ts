/**
 * 子序列模糊比對。連續命中加權、命中開頭加權，回傳分數；不命中回傳 null。
 * 原型自己寫，不為了 40 筆假資料裝一個搜尋函式庫。
 */
export const fuzzyScore = (query: string, target: string): number | null => {
  if (!query) return 0
  const q = query.toLowerCase()
  const t = target.toLowerCase()

  let score = 0
  let ti = 0
  let streak = 0

  for (const ch of q) {
    if (ch === ' ') continue
    const hit = t.indexOf(ch, ti)
    if (hit === -1) return null
    if (hit === ti && ti > 0) {
      streak += 1
      score += 3 + streak
    } else {
      streak = 0
      score += 1
    }
    if (hit === 0 || /[\s\-_/]/.test(t[hit - 1] ?? '')) score += 4
    ti = hit + 1
  }
  // 短目標優先，避免長標題靠字元多取勝
  return score - t.length * 0.01
}
