import { describe, expect, it } from 'vitest'
import { groupDeadlines } from '../src/lib/group'
import { dueLabel, fromLocalInput, toLocalInput } from '../src/lib/time'
import type { Deadline } from '../src/lib/types'
import { normalizeUrl } from '../src/lib/url'

const kyiv = 'Europe/Kyiv'

describe('час', () => {
  it('переводить київський час в UTC взимку і влітку', () => {
    expect(fromLocalInput('2026-12-23T14:30', kyiv).toISOString()).toBe('2026-12-23T12:30:00.000Z')
    expect(fromLocalInput('2026-07-01T14:30', kyiv).toISOString()).toBe('2026-07-01T11:30:00.000Z')
  })

  it('не губить час у жодному поясі навколо переведення годинника', () => {
    for (const tz of [kyiv, 'America/New_York', 'Asia/Kolkata', 'Pacific/Auckland']) {
      for (let t = Date.UTC(2026, 2, 1); t < Date.UTC(2026, 3, 10); t += 1_800_000) {
        const local = toLocalInput(new Date(t), tz)
        expect(toLocalInput(fromLocalInput(local, tz), tz)).toBe(local)
      }
    }
  })

  it('опівніч - це 00:00, а не 24:00', () => {
    expect(toLocalInput(new Date('2026-12-22T22:00:00Z'), kyiv)).toBe('2026-12-23T00:00')
  })

  it('рахує "сьогодні" і "завтра" за поясом користувача', () => {
    const now = new Date('2026-12-23T21:30:00Z') // 23:30 у Києві
    expect(dueLabel(new Date('2026-12-23T22:30:00Z'), now, kyiv)).toEqual({ day: 'завтра', time: '00:30' })
    expect(dueLabel(new Date('2026-12-23T22:30:00Z'), now, 'UTC').day).toBe('сьогодні')
  })
})

describe('групи', () => {
  const now = new Date('2026-12-23T10:00:00Z') // 12:00 у Києві
  const make = (id: string, local: string, completed_at: string | null = null): Deadline => ({
    id,
    title: id,
    subject_id: null,
    note: '',
    url: null,
    completed_at,
    due_at: fromLocalInput(local, kyiv).toISOString(),
  })

  it('розкладає по блоках, включно з межами', () => {
    const g = groupDeadlines(
      [
        make('later', '2026-12-31T00:00'),
        make('week-end', '2026-12-30T23:59'),
        make('tomorrow', '2026-12-24T00:00'),
        make('tonight', '2026-12-23T23:59'),
        make('right-now', '2026-12-23T12:00'),
        make('morning', '2026-12-23T11:59'),
        make('done', '2026-12-01T10:00', '2026-12-01T08:00:00Z'),
      ],
      now,
      kyiv,
    )
    const ids = Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.map((d) => d.id)]))
    expect(ids).toEqual({
      overdue: ['morning'],
      today: ['right-now', 'tonight'],
      week: ['tomorrow', 'week-end'],
      later: ['later'],
      done: ['done'],
    })
  })
})

describe('посилання', () => {
  it('доповнює схему і відкидає небезпечне', () => {
    expect(normalizeUrl('  ')).toBeNull()
    expect(normalizeUrl('classroom.google.com/a')).toBe('https://classroom.google.com/a')
    expect(() => normalizeUrl('javascript:alert(1)')).toThrow()
    expect(() => normalizeUrl('щось не те')).toThrow()
  })
})
