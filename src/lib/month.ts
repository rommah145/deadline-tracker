/** "2026-12" + 1 -> "2027-01" */
export function shiftMonth(month: string, by: number) {
  const [year, m] = month.split('-').map(Number)
  return new Date(Date.UTC(year, m - 1 + by, 1)).toISOString().slice(0, 7)
}

/** Дні місяця з порожніми клітинками спочатку, тиждень від понеділка */
export function monthCells(month: string): (string | null)[] {
  const [year, m] = month.split('-').map(Number)
  const lead = (new Date(Date.UTC(year, m - 1, 1)).getUTCDay() + 6) % 7
  const days = new Date(Date.UTC(year, m, 0)).getUTCDate()
  return [
    ...Array<null>(lead).fill(null),
    ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`),
  ]
}

const label = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('uk-UA', { ...options, timeZone: 'UTC' })
  return (day: string) => formatter.format(new Date(day + 'T00:00Z'))
}
export const dayTitle = label({ weekday: 'long', day: 'numeric', month: 'long' })
const monthName = label({ month: 'long' })
export const monthTitle = (month: string) => `${monthName(month + '-01')} ${month.slice(0, 4)}`
