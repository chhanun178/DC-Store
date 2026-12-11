const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const dayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' })
const fullDayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** "10:42 AM" today, "Nov 16" otherwise. */
export function formatChatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return sameDay(date, new Date()) ? timeFormat.format(date) : dayFormat.format(date)
}

export function formatClockTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : timeFormat.format(date)
}

/** Label for the divider above the first message of a day. */
export function formatDayDivider(iso: string): string {
  const date = new Date(iso)
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (sameDay(date, today)) return 'Today'
  if (sameDay(date, yesterday)) return 'Yesterday'
  return fullDayFormat.format(date)
}

export function dayKey(iso: string): string {
  const date = new Date(iso)
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase()
  return (parts[0]?.slice(0, 2) || '?').toUpperCase()
}

/**
 * Messenger-style activity label: "Active now", "Active 5m ago", "Active 3h ago".
 * Returns '' when unknown or more than a day ago.
 */
export function formatActiveStatus(presence: { online: boolean, lastSeenAt: string | null } | undefined, now = Date.now()): string {
  if (!presence) return ''
  if (presence.online) return 'Active now'
  const ago = activeAgo(presence.lastSeenAt, now)
  return ago ? `Active ${ago} ago` : ''
}

/** Compact "5m" / "3h" for the avatar badge of recently active people (under 1 hour shows minutes). */
export function activeAgo(lastSeenAt: string | null, now = Date.now()): string {
  if (!lastSeenAt) return ''
  const minutes = Math.max(1, Math.floor((now - new Date(lastSeenAt).getTime()) / 60_000))
  if (Number.isNaN(minutes)) return ''
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `${hours}h` : ''
}
