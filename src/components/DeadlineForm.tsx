import { useState, type FormEvent } from 'react'
import { dueLabel, fromLocalInput, localDay, toLocalInput } from '../lib/time'
import type { Deadline } from '../lib/types'
import { normalizeUrl } from '../lib/url'
import type { Data } from '../lib/useData'
import { DEFAULT_OFFSETS, nextReminder } from '../lib/reminders'
import { DeleteButton } from './DeleteButton'
import { Dialog } from './Dialog'
import { useNow } from './DeadlineRows'
import { OffsetsEditor } from './OffsetsEditor'
import { useAction } from './useAction'

interface Props {
  data: Data
  deadline: Deadline | null
  /** День для нового дедлайну, "2026-12-25" */
  day?: string
  readOnly: boolean
  onClose: () => void
}

export function DeadlineForm({ data, deadline, day, readOnly, onClose }: Props) {
  // Пояс фіксується на час редагування, щоб введений час не змінив значення
  const [tz] = useState(data.timezone)
  const [initialDue] = useState(() =>
    deadline ? toLocalInput(new Date(deadline.due_at), tz) : `${day ?? localDay(new Date(Date.now() + 86_400_000), tz)}T23:59`,
  )
  const [title, setTitle] = useState(deadline?.title ?? '')
  const [subjectId, setSubjectId] = useState(deadline?.subject_id ?? '')
  const [due, setDue] = useState(initialDue)
  const [note, setNote] = useState(deadline?.note ?? '')
  const [url, setUrl] = useState(deadline?.url ?? '')
  const [offsets, setOffsets] = useState(deadline?.reminder_offsets ?? null)
  const { busy, error, run } = useAction()

  const now = useNow()

  function reminderHint() {
    if (data.profile?.reminders_enabled === false) return 'Усі нагадування зараз вимкнено в налаштуваннях.'
    const active = offsets ?? data.profile?.reminder_offsets ?? DEFAULT_OFFSETS
    if (!due || !active.length) return 'Нагадувань не буде.'
    const next = nextReminder(fromLocalInput(due, tz), active, now)
    if (!next) return 'Для цієї дати час усіх нагадувань уже минув.'
    const label = dueLabel(next, now, tz)
    return `Найближче нагадування: ${label.day}, ${label.time}.`
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(
      async () =>
        data.saveDeadline(deadline?.id ?? null, {
          title: title.trim(),
          subject_id: data.subjects.some((s) => s.id === subjectId) ? subjectId : null,
          due_at: deadline && due === initialDue ? deadline.due_at : fromLocalInput(due, tz).toISOString(),
          note: note.trim(),
          url: normalizeUrl(url),
          reminder_offsets: offsets,
        }),
      onClose,
    )
  }

  return (
    <Dialog title={deadline ? 'Дедлайн' : 'Новий дедлайн'} onClose={onClose}>
      <form onSubmit={submit}>
        <fieldset disabled={readOnly || busy}>
          <label>
            Назва
            <input
              data-autofocus={!deadline}
              required
              pattern=".*\S.*"
              title="Введіть назву"
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            Предмет
            <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              <option value="">Без предмета</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Дата й час
            <input
              type="datetime-local"
              required
              max="2099-12-31T23:59"
              value={due}
              onChange={(e) => setDue(e.target.value)}
            />
          </label>
          <label>
            Нотатка
            <textarea rows={3} maxLength={5000} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
          <label>
            Посилання
            <input inputMode="url" maxLength={1900} value={url} onChange={(e) => setUrl(e.target.value)} />
          </label>
          <label>
            Нагадування
            <select
              value={offsets ? 'own' : 'default'}
              onChange={(e) =>
                setOffsets(e.target.value === 'own' ? (data.profile?.reminder_offsets ?? DEFAULT_OFFSETS) : null)
              }
            >
              <option value="default">Як у налаштуваннях</option>
              <option value="own">Свої для цього дедлайну</option>
            </select>
          </label>
          {offsets && <OffsetsEditor value={offsets} onChange={setOffsets} />}
          <p className="muted">{reminderHint()}</p>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button className="primary">Зберегти</button>
            {deadline && <DeleteButton onDelete={() => void run(() => data.deleteDeadline(deadline.id), onClose)} />}
          </div>
        </fieldset>
      </form>
    </Dialog>
  )
}
