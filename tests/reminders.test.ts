import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
// @ts-expect-error скрипт без типів
import { createDb, createUser, queryAs } from '../scripts/local-db.mjs'

const NOW = '2027-01-10T12:00:00Z'
const FCM = 'https://fcm.googleapis.com/fcm/send/'

describe('нагадування в базі', () => {
  let db: any
  let anna: string
  let bohdan: string
  const as = (user: string | null, sql: string, params: unknown[] = []) => queryAs(db, user, sql, params)
  const claim = async (now = NOW) =>
    (await db.query('select * from claim_due_reminders($1)', [now])).rows as any[]
  /** Дедлайн через стільки хвилин після NOW */
  const add = (inMinutes: number, extra = '', created = '2026-01-01') =>
    db.query(
      `insert into deadlines (user_id, title, due_at, created_at ${extra && ', reminder_offsets'})
       values ($1, 'Лаба', $2::timestamptz + make_interval(mins => $3), $4 ${extra && ', ' + extra}) returning id`,
      [anna, NOW, inMinutes, created],
    )

  beforeAll(async () => {
    db = await createDb()
    anna = await createUser(db, 'anna@example.com')
    bohdan = await createUser(db, 'bohdan@example.com')
  }, 60_000)

  beforeEach(async () => {
    await db.exec('delete from deadlines; delete from push_subscriptions; update profiles set reminders_enabled = true')
    await as(anna, 'select save_push_subscription($1, $2, $3)', [FCM + 'anna', 'k', 'a'])
  })

  it('спрацьовує для 7 днів, 3 днів, 1 дня і 3 годин, але не раніше', async () => {
    for (const m of [10080, 4320, 1440, 180]) await add(m)
    await add(181)
    await add(1441)
    expect((await claim()).map((r) => r.offset_minutes).sort((a, b) => a - b)).toEqual([180, 1440, 4320, 10080])
  })

  it('не надсилає те саме двічі, а після перенесення дати надсилає знову', async () => {
    await add(180)
    const [r] = await claim()
    expect(r).toMatchObject({ title: 'Лаба', timezone: 'Europe/Kyiv' })
    expect(r.subscriptions[0].endpoint).toBe(FCM + 'anna')
    expect(await claim()).toEqual([])
    await db.exec("update deadlines set due_at = due_at + interval '1 day'")
    expect((await claim('2027-01-11T12:00:00Z')).length).toBe(1)
  })

  it('надолужує до години запізнення, але не більше', async () => {
    await add(180 - 59)
    expect((await claim()).length).toBe(1)
    await db.exec('delete from deadlines')
    await add(180 - 61)
    expect(await claim()).toEqual([])
  })

  it('мовчить, якщо виконано, прострочено, вимкнено або додано запізно', async () => {
    await add(180)
    await db.exec('update deadlines set completed_at = now()')
    await add(-1, "'{5}'")
    await add(170, '', '2027-01-10T11:55:00Z')
    expect(await claim()).toEqual([])
    await add(180)
    await db.exec('update profiles set reminders_enabled = false')
    expect(await claim()).toEqual([])
  })

  it('власні нагадування дедлайну важливіші за загальні', async () => {
    await add(180, "'{}'")
    await add(45, "'{45}'")
    expect((await claim()).map((r) => r.offset_minutes)).toEqual([45])
  })

  it('пристрій переходить до того, хто увійшов', async () => {
    await as(bohdan, 'select save_push_subscription($1, $2, $3)', [FCM + 'anna', 'k', 'a'])
    expect(await as(anna, 'select * from push_subscriptions')).toEqual([])
    expect((await as(bohdan, 'select * from push_subscriptions')).length).toBe(1)
  })

  it('відхиляє сторонні адреси та хибні інтервали', async () => {
    for (const bad of ['http://fcm.googleapis.com/x', 'https://evil.com/', 'https://fcm.googleapis.com.evil.com/x']) {
      await expect(as(anna, 'select save_push_subscription($1, $2, $3)', [bad, 'k', 'a'])).rejects.toThrow(/check constraint/)
    }
    for (const bad of ['{1}', '{50000}', '{null}', '{5,6,7,8,9,10,11,12,13,14,15}']) {
      await expect(as(anna, 'update profiles set reminder_offsets = $1::text::int[]', [bad])).rejects.toThrow(/check constraint/)
    }
    await as(anna, "update profiles set reminder_offsets = '{}'")
    await as(anna, "update profiles set reminder_offsets = '{10080,4320,1440,180}'")
  })

  it('службові функції й таблиці закриті для користувачів', async () => {
    for (const sql of [
      'select reminder_config()',
      "select save_vapid_keys('a', 'b')",
      'select * from claim_due_reminders()',
      'select * from sent_reminders',
      'select * from private.app_config',
      "insert into push_subscriptions (endpoint, key, auth) values ('https://fcm.googleapis.com/x', 'k', 'a')",
    ]) {
      await expect(as(anna, sql)).rejects.toThrow(/permission denied/)
    }
    await expect(as(null, 'select vapid_public_key()')).rejects.toThrow(/permission denied/)
  })

  it('ключі сервера створюються один раз', async () => {
    await db.query("select save_vapid_keys('pub1', 'priv1')")
    await db.query("select save_vapid_keys('pub2', 'priv2')")
    expect(await as(anna, 'select vapid_public_key() as k')).toEqual([{ k: 'pub1' }])
  })
})
