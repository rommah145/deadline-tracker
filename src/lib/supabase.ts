import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_KEY as string | undefined

export const isConfigured = Boolean(url && key && URL.canParse(url))

export const supabase = createClient(
  isConfigured ? url! : 'https://not-configured.invalid',
  isConfigured ? key! : 'not-configured',
  { auth: { flowType: 'pkce' } },
)

/** Повідомлення для людей замість технічних */
export function humanError(error: unknown): string {
  const e = (error ?? {}) as { message?: string; code?: string; status?: number }
  if (!navigator.onLine || /fetch|network/i.test(e.message ?? '')) return 'Немає зв’язку. Спробуйте, коли з’явиться інтернет.'
  if (e.code === 'otp_expired') return 'Код неправильний або застарів. Перевірте його чи надішліть новий.'
  if (e.status === 429 || /rate_limit/.test(e.code ?? '')) return 'Забагато спроб. Зачекайте хвилину й спробуйте ще раз.'
  if (e.code === 'email_address_invalid' || e.code === 'validation_failed') return 'Перевірте адресу пошти.'
  if (e.code === 'email_address_not_authorized') return 'Пошту для листів ще не налаштовано в Supabase.'
  if (error instanceof Error && /[а-яіїєґ]/i.test(error.message)) return error.message
  return `Не вдалося виконати дію. ${e.message ?? ''}`.trim()
}
