import { beforeAll, describe, expect, it } from 'vitest'
// @ts-expect-error скрипт без типів
import { createDb, createUser, queryAs } from '../scripts/local-db.mjs'

describe('Row Level Security', () => {
  let db: any
  let anna: string
  let bohdan: string
  let subject: string
  let deadline: string
  const as = (user: string | null, sql: string, params: unknown[] = []) => queryAs(db, user, sql, params)

  beforeAll(async () => {
    db = await createDb()
    anna = await createUser(db, 'anna@example.com')
    bohdan = await createUser(db, 'bohdan@example.com')
    subject = (await as(anna, "insert into subjects (name, color) values ('Фізика', '#112233') returning id"))[0].id
    deadline = (
      await as(anna, "insert into deadlines (title, due_at, subject_id) values ('Лаба', now(), $1) returning id", [
        subject,
      ])
    )[0].id
  }, 60_000)

  it('профіль створюється автоматично, і видно лише свій', async () => {
    expect(await as(anna, 'select user_id from profiles')).toEqual([{ user_id: anna }])
  })

  it('чужих даних не видно', async () => {
    expect(await as(bohdan, 'select * from subjects')).toEqual([])
    expect(await as(bohdan, 'select * from deadlines')).toEqual([])
  })

  it('чужі дані не змінити й не видалити', async () => {
    expect(await as(bohdan, "update deadlines set title = 'x' where id = $1 returning id", [deadline])).toEqual([])
    expect(await as(bohdan, 'delete from deadlines where id = $1 returning id', [deadline])).toEqual([])
    expect(await as(bohdan, "update profiles set timezone = 'UTC' where user_id = $1 returning user_id", [anna])).toEqual([])
    expect(await as(anna, 'select title from deadlines')).toEqual([{ title: 'Лаба' }])
  })

  it('не можна створити запис від чужого імені або віддати свій', async () => {
    await expect(
      as(bohdan, "insert into subjects (user_id, name, color) values ($1, 'x', '#112233')", [anna]),
    ).rejects.toThrow(/row-level security/)
    await expect(as(anna, 'update deadlines set user_id = $1, subject_id = null', [bohdan])).rejects.toThrow(
      /row-level security/,
    )
  })

  it('не можна прив’язати дедлайн до чужого предмета', async () => {
    await expect(
      as(bohdan, "insert into deadlines (title, due_at, subject_id) values ('x', now(), $1)", [subject]),
    ).rejects.toThrow(/foreign key/)
  })

  it('без входу доступу немає', async () => {
    for (const table of ['profiles', 'subjects', 'deadlines']) {
      await expect(as(null, `select * from ${table}`)).rejects.toThrow(/permission denied/)
    }
  })

  it('небезпечні посилання база не приймає', async () => {
    await expect(
      as(anna, "insert into deadlines (title, due_at, url) values ('x', now(), 'javascript:alert(1)')"),
    ).rejects.toThrow(/check constraint/)
  })

  it('після видалення предмета дедлайн лишається', async () => {
    await as(anna, 'delete from subjects where id = $1', [subject])
    expect(await as(anna, 'select title, subject_id, user_id from deadlines')).toEqual([
      { title: 'Лаба', subject_id: null, user_id: anna },
    ])
  })
})
