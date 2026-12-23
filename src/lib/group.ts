import { daysBetween, localDay } from './time'
import type { Deadline } from './types'

export type Groups = Record<'overdue' | 'today' | 'week' | 'later' | 'done', Deadline[]>

/** "Цей тиждень" - найближчі 7 днів після сьогодні */
export function groupDeadlines(deadlines: Deadline[], now: Date, tz: string): Groups {
  const groups: Groups = { overdue: [], today: [], week: [], later: [], done: [] }
  const today = localDay(now, tz)
  const sorted = [...deadlines].sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at))
  for (const d of sorted) {
    const due = new Date(d.due_at)
    const days = daysBetween(today, localDay(due, tz))
    if (d.completed_at) groups.done.push(d)
    else if (due.getTime() < now.getTime()) groups.overdue.push(d)
    else if (days === 0) groups.today.push(d)
    else if (days <= 7) groups.week.push(d)
    else groups.later.push(d)
  }
  groups.done.sort((a, b) => Date.parse(b.completed_at!) - Date.parse(a.completed_at!))
  return groups
}
