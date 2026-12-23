import { groupDeadlines, type Groups } from '../lib/group'
import type { Deadline } from '../lib/types'
import { DeadlineRows, useNow, type RowActions } from './DeadlineRows'

const TITLES: [keyof Groups, string][] = [
  ['overdue', 'Прострочені'],
  ['today', 'Сьогодні'],
  ['week', 'Цей тиждень'],
  ['later', 'Пізніше'],
]

export function DeadlineList({ items, ...actions }: RowActions & { items: Deadline[] }) {
  const now = useNow()
  const groups = groupDeadlines(items, now, actions.data.timezone)
  const active = TITLES.filter(([key]) => groups[key].length > 0)
  const isFiltered = items.length < actions.data.deadlines.length

  return (
    <>
      {active.length === 0 && (
        <div className="empty">
          <h2>{isFiltered ? 'За цим фільтром нічого немає' : groups.done.length ? 'Усе здано' : 'Дедлайнів ще немає'}</h2>
          <p className="muted">
            {isFiltered
              ? 'Виберіть інший предмет або «Усі».'
              : groups.done.length
                ? 'Нових дедлайнів немає. Можна видихнути.'
                : 'Додайте перший дедлайн. Предмети можна створити у вкладці «Предмети».'}
          </p>
        </div>
      )}
      {active.map(([key, title]) => (
        <section key={key} className={key}>
          <h2>
            {title} <span className="count">{groups[key].length}</span>
          </h2>
          <DeadlineRows items={groups[key]} now={now} {...actions} />
        </section>
      ))}
      {groups.done.length > 0 && (
        <details>
          <summary>
            Виконані <span className="count">{groups.done.length}</span>
          </summary>
          <DeadlineRows items={groups.done} now={now} {...actions} />
        </details>
      )}
    </>
  )
}
