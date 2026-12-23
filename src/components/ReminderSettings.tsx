import { useEffect, useState } from 'react'
import { disablePush, enablePush, getPushState, type PushState } from '../lib/push'
import type { Data } from '../lib/useData'
import { OffsetsEditor } from './OffsetsEditor'
import { useAction } from './useAction'

const HINTS: Partial<Record<PushState, string>> = {
  unsupported: 'Цей браузер не підтримує сповіщення. Відкрийте застосунок в іншому браузері або на телефоні.',
  'ios-install':
    'На iPhone спершу додайте застосунок на головний екран: «Поділитися» → «На початковий екран». Потім відкрийте його звідти.',
  denied: 'Сповіщення заборонено. Дозвольте їх для цього сайту в налаштуваннях браузера й оновіть сторінку.',
}

export function ReminderSettings({ data, readOnly }: { data: Data; readOnly: boolean }) {
  const [push, setPush] = useState<PushState | null>(null)
  const { busy, error, run } = useAction()
  const { profile } = data
  const disabled = readOnly || busy

  useEffect(() => {
    void getPushState().then(setPush)
  }, [])

  if (!profile) return null

  const switchPush = (action: () => Promise<void>) =>
    void run(async () => {
      try {
        await action()
      } finally {
        setPush(await getPushState())
      }
    })

  return (
    <section className="reminders">
      <h2>Нагадування</h2>
      <label className="inline">
        <input
          type="checkbox"
          checked={profile.reminders_enabled}
          disabled={disabled}
          onChange={(e) => {
            const reminders_enabled = e.target.checked
            void run(() => data.saveProfile({ reminders_enabled }))
          }}
        />
        Нагадувати про дедлайни
      </label>

      {profile.reminders_enabled && (
        <>
          <OffsetsEditor
            value={profile.reminder_offsets}
            disabled={disabled}
            onChange={(reminder_offsets) => void run(() => data.saveProfile({ reminder_offsets }))}
          />
          {push && HINTS[push] && <p className="muted">{HINTS[push]}</p>}
          {push === 'off' && (
            <button className="primary" disabled={disabled} onClick={() => switchPush(enablePush)}>
              Увімкнути сповіщення на цьому пристрої
            </button>
          )}
          {push === 'on' && (
            <>
              <p>Сповіщення на цьому пристрої ввімкнено.</p>
              <button disabled={disabled} onClick={() => switchPush(disablePush)}>
                Вимкнути на цьому пристрої
              </button>
            </>
          )}
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
