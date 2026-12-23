import type { Deadline, Subject } from './types'

export const NO_SUBJECT = 'none'

/** Порожній вибір означає "усі". Предмети, яких уже немає, ігноруються. */
export function filterDeadlines(deadlines: Deadline[], subjects: Subject[], selected: string[]) {
  const known = new Set([NO_SUBJECT, ...subjects.map((s) => s.id)])
  const active = new Set(selected.filter((id) => known.has(id)))
  return active.size ? deadlines.filter((d) => active.has(d.subject_id ?? NO_SUBJECT)) : deadlines
}
