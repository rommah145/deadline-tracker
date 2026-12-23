// Надсилає нагадування, час яких настав. Запускається з бази щохвилини (supabase/cron.sql).
// Перевірку JWT для цієї функції вимкнено: доступ захищає власний секрет x-cron-secret.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

interface Subscription {
  id: string
  endpoint: string
  key: string
  auth: string
}
interface Reminder {
  deadline_id: string
  due_at: string
  offset_minutes: number
  title: string
  subject: string | null
  timezone: string
  subscriptions: Subscription[]
}

const url = Deno.env.get('SUPABASE_URL')!
const serviceKey =
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const db = createClient(url, serviceKey, { auth: { persistSession: false } })

async function rpc(name: string, args = {}) {
  const { data, error } = await db.rpc(name, args)
  if (error) throw new Error(`${name}: ${error.message}`)
  return data
}

const plural = new Intl.PluralRules('uk')
function timeLeft(ms: number) {
  const minutes = Math.max(1, Math.round(ms / 60_000))
  const days = Math.round(minutes / 1440)
  if (minutes >= 1380 && Math.abs(minutes - days * 1440) <= 60) {
    const word = { one: 'день', few: 'дні' }[plural.select(days) as 'one' | 'few'] ?? 'днів'
    return `${days} ${word}`
  }
  if (minutes >= 2880) return `${days} дн.`
  if (minutes >= 120) return `${Math.round(minutes / 60)} год`
  return `${minutes} хв`
}

function message(r: Reminder) {
  const due = new Date(r.due_at)
  const options: Intl.DateTimeFormatOptions = {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  }
  let when: string
  try {
    when = due.toLocaleString('uk-UA', { ...options, timeZone: r.timezone })
  } catch {
    when = due.toLocaleString('uk-UA', { ...options, timeZone: 'Europe/Kyiv' })
  }
  return JSON.stringify({
    title: r.title,
    body: [`Залишилося ${timeLeft(due.getTime() - Date.now())}`, when, r.subject].filter(Boolean).join(' · '),
    tag: r.deadline_id,
  })
}

Deno.serve(async (request) => {
  try {
    let config = await rpc('reminder_config')
    if (!config.cron_secret || request.headers.get('x-cron-secret') !== config.cron_secret) {
      return new Response('forbidden', { status: 403 })
    }
    if (!config.vapid_public) {
      const keys = webpush.generateVAPIDKeys()
      await rpc('save_vapid_keys', { p_public: keys.publicKey, p_private: keys.privateKey })
      config = await rpc('reminder_config')
    }

    const vapidDetails = { subject: url, publicKey: config.vapid_public, privateKey: config.vapid_private }
    const reminders: Reminder[] = (await rpc('claim_due_reminders')) ?? []
    let sent = 0
    let failed = 0

    await Promise.all(
      reminders.map(async (r) => {
        const body = message(r)
        const ttl = Math.max(60, Math.floor((Date.parse(r.due_at) - Date.now()) / 1000))
        const results = await Promise.all(
          r.subscriptions.map(async (s) => {
            try {
              const details = webpush.generateRequestDetails(
                { endpoint: s.endpoint, keys: { p256dh: s.key, auth: s.auth } },
                body,
                { vapidDetails, TTL: ttl, urgency: 'high' },
              )
              const response = await fetch(details.endpoint, {
                method: 'POST',
                headers: details.headers as Record<string, string>,
                body: details.body,
                redirect: 'error',
                signal: AbortSignal.timeout(10_000),
              })
              await response.body?.cancel()
              if (response.ok) return 'sent'
              // Пристрій відписався або застосунок видалено
              if (response.status === 404 || response.status === 410) {
                await db.from('push_subscriptions').delete().eq('id', s.id)
                return 'gone'
              }
              console.error('push failed', response.status, new URL(s.endpoint).host)
              return 'failed'
            } catch (e) {
              console.error('push error', e instanceof Error ? e.message : e)
              return 'failed'
            }
          }),
        )
        sent += results.filter((x) => x === 'sent').length
        failed += results.filter((x) => x === 'failed').length
        // Не дійшло на жоден пристрій: спробувати ще раз за хвилину
        if (!results.includes('sent') && results.includes('failed')) {
          await db
            .from('sent_reminders')
            .delete()
            .eq('deadline_id', r.deadline_id)
            .eq('due_at', r.due_at)
            .eq('offset_minutes', r.offset_minutes)
        }
      }),
    )
    return Response.json({ reminders: reminders.length, sent, failed })
  } catch (e) {
    console.error(e)
    return new Response('error', { status: 500 })
  }
})
