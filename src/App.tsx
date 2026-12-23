import { useEffect, useState } from 'react'
import { Calendar } from './components/Calendar'
import { DeadlineForm } from './components/DeadlineForm'
import { DeadlineList } from './components/DeadlineList'
import { Login } from './components/Login'
import { Settings } from './components/Settings'
import { SubjectFilter } from './components/SubjectFilter'
import { Subjects } from './components/Subjects'
import { filterDeadlines } from './lib/filter'
import { syncPush } from './lib/push'
import { humanError, isConfigured } from './lib/supabase'
import type { Deadline } from './lib/types'
import { useData } from './lib/useData'
import { useSession, type User } from './lib/useSession'

export function App() {
  const user = useSession()
  if (!isConfigured) {
    return (
      <main className="center">
        <h1>Майже готово</h1>
        <p>Застосунок ще не під’єднано до Supabase. Кроки описано у файлі README.md.</p>
      </main>
    )
  }
  if (user === undefined) return <main className="center muted">Завантаження…</main>
  if (user === null) return <Login />
  return <Main key={user.id} user={user} />
}

const TABS = { list: 'Дедлайни', calendar: 'Календар', subjects: 'Предмети', settings: 'Налаштування' } as const

function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

function Main({ user }: { user: User }) {
  const data = useData(user.id)
  const online = useOnline()
  const [tab, setTab] = useState<keyof typeof TABS>('list')
  const [editing, setEditing] = useState<{ deadline: Deadline | null; day?: string } | null>(null)
  const [filter, setFilter] = useState<string[]>([])
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 5000)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    syncPush().catch(console.error)
  }, [])

  const actions = {
    data,
    readOnly: !online,
    onOpen: (deadline: Deadline) => setEditing({ deadline }),
    onToggle: (d: Deadline) => void data.setCompleted(d.id, !d.completed_at).catch((e) => setToast(humanError(e))),
  }
  const items = filterDeadlines(data.deadlines, data.subjects, filter)

  return (
    <div className="shell">
      <header className="top">
        <h1>{TABS[tab]}</h1>
        {tab === 'list' && (
          <button className="primary" disabled={!online || !data.ready} onClick={() => setEditing({ deadline: null })}>
            Додати дедлайн
          </button>
        )}
      </header>

      {!online && <p className="notice">Немає інтернету. Показано збережені дані, зміни поки недоступні.</p>}
      {online && data.error != null && (
        <p className="notice" role="alert">
          {humanError(data.error)} <button onClick={() => void data.refresh()}>Оновити</button>
        </p>
      )}

      <main>
        {data.ready && (tab === 'list' || tab === 'calendar') && (
          <SubjectFilter subjects={data.subjects} selected={filter} onChange={setFilter} />
        )}
        {!data.ready ? (
          online && data.error == null && <p className="muted">Завантаження…</p>
        ) : tab === 'list' ? (
          <DeadlineList items={items} {...actions} />
        ) : tab === 'calendar' ? (
          <Calendar items={items} onAdd={(day) => setEditing({ deadline: null, day })} {...actions} />
        ) : tab === 'subjects' ? (
          <Subjects data={data} readOnly={!online} />
        ) : (
          <Settings data={data} email={user.email} readOnly={!online} />
        )}
      </main>

      <nav className="tabs" aria-label="Розділи">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((key) => (
          <button key={key} aria-current={tab === key ? 'page' : undefined} onClick={() => setTab(key)}>
            {TABS[key]}
          </button>
        ))}
      </nav>

      {editing && (
        <DeadlineForm
          data={data}
          deadline={editing.deadline}
          day={editing.day}
          readOnly={!online}
          onClose={() => setEditing(null)}
        />
      )}
      <div className="toast" role="status">
        {toast}
      </div>
    </div>
  )
}
