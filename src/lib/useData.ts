import { useCallback, useEffect, useRef, useState } from 'react'
import { readCache, writeCache, type Snapshot } from './cache'
import { supabase } from './supabase'
import { deviceTimezone, isTimezone } from './time'
import type { Deadline, DeadlineInput, Profile, Subject } from './types'

const EMPTY: Snapshot = { profile: null, subjects: [], deadlines: [] }
const PAGE = 1000 // Supabase віддає не більше 1000 рядків за запит

async function loadDeadlines() {
  const all: Deadline[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from('deadlines')
      .select('*')
      .order('due_at')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    all.push(...data)
    if (data.length < PAGE) return all
  }
}

async function loadAll(): Promise<Snapshot> {
  const [profile, subjects, deadlines] = await Promise.all([
    supabase.from('profiles').select('*').limit(1),
    supabase.from('subjects').select('*').order('name'),
    loadDeadlines(),
  ])
  if (profile.error) throw profile.error
  if (subjects.error) throw subjects.error
  return { profile: profile.data[0] ?? null, subjects: subjects.data, deadlines }
}

/** Рядок могли видалити на іншому пристрої: тоді оновлення нічого не змінює */
function ensureSaved(result: { data: unknown[] | null; error: unknown }) {
  if (result.error) throw result.error
  if (!result.data?.length) throw new Error('Цей запис уже видалено на іншому пристрої.')
}

export function useData(userId: string) {
  const [cached] = useState(() => readCache(userId))
  const [data, setData] = useState<Snapshot>(cached ?? EMPTY)
  const [ready, setReady] = useState(cached !== null)
  const [error, setError] = useState<unknown>(null)
  const latest = useRef(0)

  const refresh = useCallback(async () => {
    const request = ++latest.current
    try {
      const next = await loadAll()
      if (request !== latest.current) return // є новіший запит
      setData(next)
      writeCache(userId, next)
      setError(null)
      setReady(true)
    } catch (e) {
      if (request === latest.current) setError(e)
    }
  }, [userId])

  useEffect(() => {
    void refresh()
    let timer: ReturnType<typeof setTimeout> | undefined
    const soon = () => {
      clearTimeout(timer)
      timer = setTimeout(refresh, 300)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') soon()
    }

    const channel = supabase
      .channel('my-data')
      .on('postgres_changes', { event: '*', schema: 'public' }, soon)
      .subscribe()
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('online', soon)

    return () => {
      latest.current++ // відповідь після виходу з акаунта ігнорується
      clearTimeout(timer)
      void supabase.removeChannel(channel)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('online', soon)
    }
  }, [refresh])

  // Сервер має знати актуальний пояс: він знадобиться для тексту нагадувань
  const { profile } = data
  useEffect(() => {
    const device = deviceTimezone()
    if (!profile?.timezone_auto || profile.timezone === device || !navigator.onLine) return
    void supabase
      .from('profiles')
      .update({ timezone: device })
      .eq('user_id', userId)
      .then(() => {})
  }, [profile?.timezone_auto, profile?.timezone, userId])

  const timezone =
    profile && !profile.timezone_auto && isTimezone(profile.timezone) ? profile.timezone : deviceTimezone()

  return {
    ...data,
    timezone,
    ready,
    error,
    refresh,

    async saveDeadline(id: string | null, input: DeadlineInput) {
      if (id) ensureSaved(await supabase.from('deadlines').update(input).eq('id', id).select('id'))
      else {
        const { error } = await supabase.from('deadlines').insert(input)
        if (error) throw error
      }
      await refresh()
    },

    async setCompleted(id: string, done: boolean) {
      const completed_at = done ? new Date().toISOString() : null
      const patch = (value: string | null) =>
        setData((d) => ({
          ...d,
          deadlines: d.deadlines.map((x) => (x.id === id ? { ...x, completed_at: value } : x)),
        }))
      const before = data.deadlines.find((x) => x.id === id)?.completed_at ?? null
      latest.current++ // старіша відповідь не має повернути попередній стан
      patch(completed_at)
      try {
        ensureSaved(await supabase.from('deadlines').update({ completed_at }).eq('id', id).select('id'))
      } catch (e) {
        patch(before)
        throw e
      } finally {
        void refresh()
      }
    },

    async deleteDeadline(id: string) {
      const { error } = await supabase.from('deadlines').delete().eq('id', id)
      if (error) throw error
      await refresh()
    },

    async saveSubject(id: string | null, input: Omit<Subject, 'id'>) {
      if (id) ensureSaved(await supabase.from('subjects').update(input).eq('id', id).select('id'))
      else {
        const { error } = await supabase.from('subjects').insert(input)
        if (error) throw error
      }
      await refresh()
    },

    async deleteSubject(id: string) {
      const { error } = await supabase.from('subjects').delete().eq('id', id)
      if (error) throw error
      await refresh()
    },

    async saveProfile(input: Partial<Omit<Profile, 'user_id'>>) {
      ensureSaved(await supabase.from('profiles').update(input).eq('user_id', userId).select('user_id'))
      await refresh()
    },
  }
}

export type Data = ReturnType<typeof useData>
