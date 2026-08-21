import type { User } from '../data/seed'

export const Avatar = ({ user, size = 20 }: { user: User | null; size?: number }) => {
  if (!user) {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-line text-ink-3"
        style={{ width: size, height: size, fontSize: size * 0.42 }}
        aria-label="未指派"
        title="未指派"
      >
        ?
      </span>
    )
  }
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full font-medium text-canvas"
      style={{
        width: size,
        height: size,
        fontSize: size * 0.4,
        background: user.tint,
      }}
      aria-label={user.name}
      title={user.name}
    >
      {user.initials}
    </span>
  )
}
