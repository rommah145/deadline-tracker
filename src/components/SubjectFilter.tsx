import { NO_SUBJECT } from '../lib/filter'
import type { Subject } from '../lib/types'

interface Props {
  subjects: Subject[]
  selected: string[]
  onChange: (selected: string[]) => void
}

export function SubjectFilter({ subjects, selected, onChange }: Props) {
  if (!subjects.length) return null
  const options = [...subjects, { id: NO_SUBJECT, name: 'Без предмета', color: 'var(--field)' }]
  const active = selected.filter((id) => options.some((o) => o.id === id))
  const toggle = (id: string) => onChange(active.includes(id) ? active.filter((x) => x !== id) : [...active, id])

  return (
    <div className="filter" role="group" aria-label="Фільтр за предметами">
      <button aria-pressed={active.length === 0} onClick={() => onChange([])}>
        Усі
      </button>
      {options.map((s) => (
        <button key={s.id} aria-pressed={active.includes(s.id)} onClick={() => toggle(s.id)}>
          <i style={{ background: s.color }} />
          {s.name}
        </button>
      ))}
    </div>
  )
}
