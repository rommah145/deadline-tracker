export const DEFAULT_OFFSETS = [10080, 4320, 1440, 180]
export const MIN_OFFSET = 5
export const MAX_OFFSET = 43200 // 30 днів
export const MAX_COUNT = 10

const plural = new Intl.PluralRules('uk')
const WORDS = {
  day: ['день', 'дні', 'днів'],
  hour: ['годину', 'години', 'годин'],
  minute: ['хвилину', 'хвилини', 'хвилин'],
}

function count(n: number, unit: keyof typeof WORDS) {
  const [one, few, many] = WORDS[unit]
  const form = plural.select(n)
  return `${n} ${form === 'one' ? one : form === 'few' ? few : many}`
}

/** 1440 -> "1 день", 180 -> "3 години", 90 -> "90 хвилин" */
export function offsetLabel(minutes: number) {
  if (minutes % 1440 === 0) return count(minutes / 1440, 'day')
  if (minutes % 60 === 0) return count(minutes / 60, 'hour')
  return count(minutes, 'minute')
}

/** Коли прийде найближче нагадування; null, якщо всі моменти вже минули */
export function nextReminder(due: Date, offsets: number[], now: Date): Date | null {
  const upcoming = offsets.map((m) => due.getTime() - m * 60_000).filter((t) => t > now.getTime())
  return upcoming.length ? new Date(Math.min(...upcoming)) : null
}

export function addOffset(list: number[], minutes: number): number[] {
  if (!Number.isInteger(minutes) || minutes < MIN_OFFSET || minutes > MAX_OFFSET) {
    throw new Error('Вкажіть час від 5 хвилин до 30 днів.')
  }
  if (list.includes(minutes)) throw new Error('Таке нагадування вже є.')
  if (list.length >= MAX_COUNT) throw new Error('Можна додати не більше 10 нагадувань.')
  return [...list, minutes].sort((a, b) => b - a)
}
