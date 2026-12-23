import { useEffect, useState } from 'react'
import { clearCache } from './cache'
import { supabase } from './supabase'

export interface User {
  id: string
  email: string
}

const LAST_USER = 'dt:last-user'

function readLastUser(): User | null {
  try {
    return JSON.parse(localStorage.getItem(LAST_USER) ?? 'null')
  } catch {
    return null
  }
}

/** undefined - ще перевіряємо, null - не увійшли */
export function useSession() {
  const [user, setUser] = useState<User | null | undefined>(undefined)

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        const next = { id: session.user.id, email: session.user.email ?? '' }
        localStorage.setItem(LAST_USER, JSON.stringify(next))
        // Той самий об'єкт, щоб оновлення токена не перезавантажувало дані
        setUser((prev) => (prev?.id === next.id && prev.email === next.email ? prev : next))
        return
      }
      if (event === 'SIGNED_OUT') {
        localStorage.removeItem(LAST_USER)
        clearCache()
        setUser(null)
        return
      }
      // Без інтернету сесію не оновити, тож показуємо збережені дані лише для перегляду
      setUser(navigator.onLine ? null : readLastUser())
    })
    return () => data.subscription.unsubscribe()
  }, [])

  return user
}
