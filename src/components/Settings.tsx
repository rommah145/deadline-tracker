import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { disablePush } from '../lib/push'
import { getTheme, setTheme, type Theme } from '../lib/theme'
import { deviceTimezone } from '../lib/time'
import type { Data } from '../lib/useData'
import { ReminderSettings } from './ReminderSettings'
import { useAction } from './useAction'

const ZONES = Intl.supportedValuesOf('timeZone')

export function Settings({ data, email, readOnly }: { data: Data; email: string; readOnly: boolean }) {
  const [theme, setThemeState] = useState<Theme>(getTheme)
  const { busy, error, run } = useAction()
  const zone = data.profile && !data.profile.timezone_auto ? data.profile.timezone : ''
  const zones = zone && !ZONES.includes(zone) ? [zone, ...ZONES] : ZONES

  return (
    <div className="settings">
      <ReminderSettings data={data} readOnly={readOnly} />

      <label>
        Тема
        <select
          value={theme}
          onChange={(e) => {
            const next = e.target.value as Theme
            setTheme(next)
            setThemeState(next)
          }}
        >
          <option value="auto">Як на пристрої</option>
          <option value="light">Світла</option>
          <option value="dark">Темна</option>
        </select>
      </label>

      <label>
        Часовий пояс
        <select
          value={zone}
          disabled={readOnly || busy}
          onChange={(e) => {
            const value = e.target.value
            void run(() => data.saveProfile({ timezone: value || deviceTimezone(), timezone_auto: !value }))
          }}
        >
          <option value="">Автоматично ({deviceTimezone()})</option>
          {zones.map((z) => (
            <option key={z} value={z}>
              {z}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <p className="muted">Ви увійшли як {email}</p>
      <button
        disabled={busy}
        onClick={() =>
          void run(async () => {
            // Інакше нагадування й далі приходили б на цей пристрій
            await disablePush().catch(console.error)
            const { error } = await supabase.auth.signOut({ scope: 'local' })
            if (error) throw error
          })
        }
      >
        Вийти
      </button>
    </div>
  )
}
