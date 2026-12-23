// Час зберігається в UTC. Тут - перетворення в часовий пояс користувача і назад.

const DAY = 86_400_000

export const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Kyiv'

export function isTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat('uk', { timeZone: tz })
    return true
  } catch {
    return false
  }
}

const formatters = new Map<string, Intl.DateTimeFormat>()

function formatter(options: Intl.DateTimeFormatOptions, tz: string) {
  const key = tz + JSON.stringify(options)
  let found = formatters.get(key)
  if (!found) {
    found = new Intl.DateTimeFormat('uk-UA', { ...options, timeZone: tz })
    formatters.set(key, found)
  }
  return found
}

const INPUT: Intl.DateTimeFormatOptions = {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
}

/** UTC -> "2026-12-23T14:30" за місцевим часом (формат поля datetime-local) */
export function toLocalInput(date: Date, tz: string) {
  const p = Object.fromEntries(formatter(INPUT, tz).formatToParts(date).map((x) => [x.type, x.value]))
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

export const localDay = (date: Date, tz: string) => toLocalInput(date, tz).slice(0, 10)

/** "2026-12-23T14:30" за місцевим часом -> UTC, з урахуванням літнього часу */
export function fromLocalInput(local: string, tz: string) {
  const wall = Date.parse(local.slice(0, 16) + ':00Z')
  const offset = (at: number) => Date.parse(toLocalInput(new Date(at), tz) + ':00Z') - at
  const guess = wall - offset(wall)
  return new Date(wall - offset(guess))
}

export const daysBetween = (fromDay: string, toDay: string) =>
  Math.round((Date.parse(toDay + 'T00:00Z') - Date.parse(fromDay + 'T00:00Z')) / DAY)

export function dueLabel(due: Date, now: Date, tz: string) {
  const dueLocal = toLocalInput(due, tz)
  const today = localDay(now, tz)
  const time = dueLocal.slice(11)
  const diff = daysBetween(today, dueLocal.slice(0, 10))
  if (diff === 0) return { day: 'сьогодні', time }
  if (diff === 1) return { day: 'завтра', time }
  if (diff === -1) return { day: 'вчора', time }
  const sameYear = today.slice(0, 4) === dueLocal.slice(0, 4)
  const options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }
  if (!sameYear) options.year = 'numeric'
  return { day: formatter(options, tz).format(due), time }
}
