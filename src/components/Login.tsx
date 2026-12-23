import { supabase } from '../lib/supabase'
import { useAction } from './useAction'

const isDemo = Boolean(import.meta.env.VITE_DEMO)

export function Login() {
  const { busy, error, run } = useAction()

  const signIn = () =>
    run(async () => {
      const { error } = isDemo
        ? await supabase.auth.verifyOtp({ email: 'demo@example.com', token: '123456', type: 'email' })
        : await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: location.origin + location.pathname },
          })
      if (error) throw error
    })

  return (
    <main className="center login">
      <h1>Трекер дедлайнів</h1>
      <p className="muted">Усі здачі, іспити й лабораторні в одному списку.</p>
      <button className="primary" disabled={busy} onClick={() => void signIn()}>
        {isDemo ? 'Увійти в демо' : 'Увійти через Google'}
      </button>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p>
        <a className="muted" href="./privacy.html">
          Політика конфіденційності
        </a>
      </p>
    </main>
  )
}
