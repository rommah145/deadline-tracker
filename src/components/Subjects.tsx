import { useState, type FormEvent } from 'react'
import type { Subject } from '../lib/types'
import type { Data } from '../lib/useData'
import { DeleteButton } from './DeleteButton'
import { Dialog } from './Dialog'
import { useAction } from './useAction'

const COLORS: [string, string][] = [
  ['#d64545', 'Червоний'],
  ['#e07b1a', 'Помаранчевий'],
  ['#c9a20c', 'Жовтий'],
  ['#3f9a4b', 'Зелений'],
  ['#1597a5', 'Бірюзовий'],
  ['#3478d4', 'Синій'],
  ['#7d5bd0', 'Фіолетовий'],
  ['#cf4f93', 'Рожевий'],
]

export function Subjects({ data, readOnly }: { data: Data; readOnly: boolean }) {
  const [editing, setEditing] = useState<Subject | 'new' | null>(null)

  return (
    <>
      {data.subjects.length === 0 ? (
        <div className="empty">
          <h2>Предметів ще немає</h2>
          <p className="muted">Додайте предмет і колір, щоб легше розрізняти дедлайни.</p>
        </div>
      ) : (
        <ul className="list">
          {data.subjects.map((s) => (
            <li key={s.id} className="row">
              <button className="open subject-row" onClick={() => setEditing(s)}>
                <i style={{ background: s.color }} />
                <span className="title">{s.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button className="primary" disabled={readOnly} onClick={() => setEditing('new')}>
        Додати предмет
      </button>
      {editing && (
        <SubjectForm
          data={data}
          subject={editing === 'new' ? null : editing}
          readOnly={readOnly}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  )
}

function SubjectForm(props: { data: Data; subject: Subject | null; readOnly: boolean; onClose: () => void }) {
  const { data, subject, readOnly, onClose } = props
  const [name, setName] = useState(subject?.name ?? '')
  const [color, setColor] = useState(subject?.color ?? COLORS[data.subjects.length % COLORS.length][0])
  const { busy, error, run } = useAction()
  const isCustom = !COLORS.some(([c]) => c === color)

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(() => data.saveSubject(subject?.id ?? null, { name: name.trim(), color }), onClose)
  }

  return (
    <Dialog title={subject ? 'Предмет' : 'Новий предмет'} onClose={onClose}>
      <form onSubmit={submit}>
        <fieldset disabled={readOnly || busy}>
          <label>
            Назва
            <input
              data-autofocus={!subject}
              required
              pattern=".*\S.*"
              title="Введіть назву"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <div role="radiogroup" aria-label="Колір" className="colors">
            {COLORS.map(([value, label]) => (
              <input
                key={value}
                type="radio"
                name="color"
                aria-label={label}
                style={{ background: value }}
                checked={color === value}
                onChange={() => setColor(value)}
              />
            ))}
          </div>
          <label className="inline">
            Інший колір
            <input type="color" value={color} data-active={isCustom} onChange={(e) => setColor(e.target.value)} />
          </label>
          {subject && <p className="muted">Якщо видалити предмет, його дедлайни залишаться без предмета.</p>}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="primary">Зберегти</button>
            {subject && <DeleteButton onDelete={() => void run(() => data.deleteSubject(subject.id), onClose)} />}
          </div>
        </fieldset>
      </form>
    </Dialog>
  )
}
