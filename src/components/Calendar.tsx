import { useState } from 'react'
import { dayTitle, monthCells, monthTitle, shiftMonth } from '../lib/month'
import { localDay } from '../lib/time'
import type { Deadline } from '../lib/types'
import { DeadlineRows, useNow, type RowActions } from './DeadlineRows'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Нд']

export function Calendar({ items, onAdd, ...actions }: RowActions & { items: Deadline[]; onAdd: (day: string) => void }) {
  const now = useNow()
  const { timezone, subjects } = actions.data
  const today = localDay(now, timezone)
  const [selected, setSelected] = useState(today)
  const [month, setMonth] = useState(today.slice(0, 7))

  const colors = new Map(subjects.map((s) => [s.id, s.color]))
  const byDay = new Map<string, Deadline[]>()
  for (const d of [...items].sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at))) {
    const day = localDay(new Date(d.due_at), timezone)
    byDay.set(day, [...(byDay.get(day) ?? []), d])
  }
  const chosen = byDay.get(selected) ?? []

  return (
    <>
      <div className="month">
        <button aria-label="Попередній місяць" onClick={() => setMonth(shiftMonth(month, -1))}>
          ‹
        </button>
        <h2 aria-live="polite">{monthTitle(month)}</h2>
        <button aria-label="Наступний місяць" onClick={() => setMonth(shiftMonth(month, 1))}>
          ›
        </button>
        <button
          onClick={() => {
            setMonth(today.slice(0, 7))
            setSelected(today)
          }}
        >
          Сьогодні
        </button>
      </div>

      <div className="days">
        {WEEKDAYS.map((d) => (
          <span key={d} className="muted" aria-hidden="true">
            {d}
          </span>
        ))}
        {monthCells(month).map((day, i) => {
          if (!day) return <span key={i} />
          const list = byDay.get(day) ?? []
          return (
            <button
              key={day}
              className={day === today ? 'day today' : 'day'}
              aria-pressed={day === selected}
              aria-label={`${dayTitle(day)}, дедлайнів: ${list.length}`}
              onClick={() => setSelected(day)}
            >
              {Number(day.slice(8))}
              <span className="dots">
                {list.slice(0, 3).map((d) => (
                  <i
                    key={d.id}
                    className={d.completed_at ? 'faded' : undefined}
                    style={{ background: colors.get(d.subject_id ?? '') ?? 'var(--field)' }}
                  />
                ))}
                {list.length > 3 && <small>+{list.length - 3}</small>}
              </span>
            </button>
          )
        })}
      </div>

      <section>
        <h2>{dayTitle(selected)}</h2>
        {chosen.length ? (
          <DeadlineRows items={chosen} now={now} {...actions} />
        ) : (
          <p className="muted day-empty">На цей день дедлайнів немає.</p>
        )}
        <button disabled={actions.readOnly} onClick={() => onAdd(selected)}>
          Додати на цей день
        </button>
      </section>
    </>
  )
}
