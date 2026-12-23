// Справжній Postgres у пам'яті з нашими міграціями і мінімумом того, що додає Supabase.
import { PGlite } from '@electric-sql/pglite'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const migrations = join(import.meta.dirname, '../supabase/migrations')

export async function createDb() {
  const db = new PGlite()
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text unique);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.sub', true), '')::uuid $$;
    create publication supabase_realtime;
  `)
  for (const file of readdirSync(migrations).sort()) await db.exec(readFileSync(join(migrations, file), 'utf8'))
  return db
}

export async function createUser(db, email) {
  const { rows } = await db.query(
    'insert into auth.users (email) values ($1) on conflict (email) do update set email = excluded.email returning id',
    [email],
  )
  return rows[0].id
}

/** Виконує запит так, як це робить Supabase: від імені користувача, з RLS */
export function queryAs(db, userId, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.query("select set_config('request.jwt.sub', $1, true)", [userId ?? ''])
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`)
    return (await tx.query(sql, params)).rows
  })
}
