const groups: [string, [string, string][]][] = [
  [
    '瀏覽',
    [
      ['j / ↓', '下一列'],
      ['k / ↑', '上一列'],
      ['Enter', '開啟 detail'],
      ['Esc', '清除選取 → 關閉 detail'],
    ],
  ],
  [
    '修改',
    [
      ['s', '狀態選單'],
      ['a', '指派選單'],
      ['p', '優先級選單'],
      ['l', '標籤選單（多選，Esc 關閉）'],
    ],
  ],
  [
    '批次與命令',
    [
      ['x', '選取／取消選取這一列'],
      ['⌘K / Ctrl+K', '命令面板'],
      ['?', '這張表'],
    ],
  ],
]

export const ShortcutHelp = ({ onClose }: { onClose: () => void }) => (
  <div
    className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px]"
    onMouseDown={onClose}
    role="presentation"
  >
    <div
      className="mx-auto mt-[16vh] w-[30rem] max-w-[92vw] rounded-xl border border-line bg-raised p-5 shadow-2xl shadow-black/70"
      onMouseDown={(e) => e.stopPropagation()}
      role="dialog"
      aria-label="鍵盤快捷鍵"
    >
      <h2 className="mb-4 text-[14px] font-semibold text-ink">鍵盤快捷鍵</h2>
      {groups.map(([title, rows]) => (
        <section key={title} className="mb-4 last:mb-0">
          <h3 className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-ink-3">
            {title}
          </h3>
          {rows.map(([key, desc]) => (
            <div key={key} className="flex items-center gap-3 py-1 text-[13px]">
              <kbd className="w-24 shrink-0 rounded border border-line px-1.5 py-0.5 text-center text-[11px] text-ink-2">
                {key}
              </kbd>
              <span className="text-ink-2">{desc}</span>
            </div>
          ))}
        </section>
      ))}
      <p className="mt-4 border-t border-line-soft pt-3 text-[11px] leading-5 text-ink-3">
        所有變更是本地的樂觀更新，刻意延遲 150ms 才「確認」——變淡的是尚未確認，
        閃一下邊框的是剛確認。
      </p>
    </div>
  </div>
)
