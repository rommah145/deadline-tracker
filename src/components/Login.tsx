import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAction } from './useAction'

const appUrl = location.origin + location.pathname

export function Login() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const { busy, error, run, clearError } = useAction()

  const google = () =>
    run(async () => {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: appUrl },
      })
      if (error) throw error
    })

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => {
      const { error } = sent
        ? await supabase.auth.verifyOtp({ email, token: code, type: 'email' })
        : await supabase.auth.signInWithOtp({ email, options: { emailRedirectTo: appUrl } })
      if (error) throw error
      setSent(true)
    })
  }

  return (
    <main className="center login">
      <h1>Трекер дедлайнів</h1>
      <p className="muted">Усі здачі, іспити й лабораторні в одному списку.</p>

      <form onSubmit={submit}>
        {sent ? (
          <>
            <p>
              Код надіслано на <strong>{email}</strong>. Якщо листа немає, перевірте «Спам».
            </p>
            <label>
              Код із листа
              <input
                key="code"
                autoFocus
                required
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6,10}"
                title="Лише цифри з листа"
                maxLength={10}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              />
            </label>
          </>
        ) : (
          <label>
            Електронна пошта
            <input
              key="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value.trim())}
            />
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          {sent ? 'Увійти' : 'Надіслати код'}
        </button>
      </form>

      {sent ? (
        <button
          disabled={busy}
          onClick={() => {
            setSent(false)
            setCode('')
            clearError()
          }}
        >
          Інша адреса або новий код
        </button>
      ) : (
        <button disabled={busy} onClick={() => void google()}>
          Увійти через Google
        </button>
      )}
      <p>
        <a className="muted" href="./privacy.html">
          Політика конфіденційності
        </a>
      </p>
    </main>
  )
}
