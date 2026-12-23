import { useEffect, useState } from 'react'
import { dueLabel } from '../lib/time'
import type { Deadline } from '../lib/types'
import type { Data } from '../lib/useData'

export interface RowActions {
  data: Data
  readOnly: boolean
  onOpen: (d: Deadline) => void
  onToggle: (d: Deadline) => void
}

/** Поточний час, що оновлюється: дедлайн сам переходить у "Прострочені" */
export function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return now
}

export function DeadlineRows({ items, now, data, readOnly, onOpen, onToggle }: RowActions & { items: Deadline[]; now: Date }) {
  const subjects = new Map(data.subjects.map((s) => [s.id, s]))
  return (
    <ul className="list">
      {items.map((d) => {
        const subject = d.subject_id ? subjects.get(d.subject_id) : undefined
        const due = dueLabel(new Date(d.due_at), now, data.timezone)
        return (
          <li key={d.id} className={d.completed_at ? 'row done' : 'row'}>
            <label className="check">
              <input
                type="checkbox"
                checked={!!d.completed_at}
                disabled={readOnly}
                aria-label={`Виконано: ${d.title}`}
                onChange={() => onToggle(d)}
              />
            </label>
            <button className="open" onClick={() => onOpen(d)}>
              <span className="what">
                <span className="title">{d.title}</span>
                <span className="subject">
                  <i style={{ background: subject?.color ?? 'var(--field)' }} />
                  {subject?.name ?? 'Без предмета'}
                </span>
              </span>
              <span className="when">
                <b>{due.time}</b>
                {due.day}
              </span>
            </button>
            {d.url && (
              <a
                className="link"
                href={d.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Посилання: ${d.title}`}
              >
                ↗
              </a>
            )}
          </li>
        )
      })}
    </ul>
  )
}
