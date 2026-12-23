import { useState } from 'react'
import { humanError } from '../lib/supabase'

/** Стан "зберігається / помилка" для форм */
export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(action: () => Promise<void>, onSuccess?: () => void) {
    setBusy(true)
    setError('')
    try {
      await action()
      onSuccess?.()
    } catch (e) {
      setError(humanError(e))
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, run, clearError: () => setError('') }
}
