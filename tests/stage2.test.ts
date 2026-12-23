import { describe, expect, it } from 'vitest'
import { filterDeadlines } from '../src/lib/filter'
import { monthCells, monthTitle, shiftMonth } from '../src/lib/month'
import { addOffset, nextReminder, offsetLabel } from '../src/lib/reminders'
import type { Deadline } from '../src/lib/types'

describe('календар', () => {
  it('починає тиждень з понеділка і знає довжину місяців', () => {
    const december = monthCells('2026-12') // 1 грудня 2026 - вівторок
    expect(december.slice(0, 2)).toEqual([null, '2026-12-01'])
    expect(december.at(-1)).toBe('2026-12-31')
    expect(monthCells('2026-02').length).toBe(6 + 28) // 1 лютого - неділя
    expect(monthCells('2028-02').at(-1)).toBe('2028-02-29')
  })
  it('перемикає місяці через рік', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(monthTitle('2026-12')).toBe('грудень 2026')
  })
})

describe('фільтр', () => {
  const items = [{ id: 'a', subject_id: 's1' }, { id: 'b', subject_id: 's2' }, { id: 'c', subject_id: null }] as Deadline[]
  const subjects = ['s1', 's2'].map((id) => ({ id, name: id, color: '#000000' }))
  const ids = (selected: string[]) => filterDeadlines(items, subjects, selected).map((d) => d.id)
  it('вибирає один, кілька, без предмета та ігнорує видалені', () => {
    expect(ids([])).toEqual(['a', 'b', 'c'])
    expect(ids(['s1'])).toEqual(['a'])
    expect(ids(['s1', 'none'])).toEqual(['a', 'c'])
    expect(ids(['deleted'])).toEqual(['a', 'b', 'c'])
  })
})

describe('інтервали нагадувань', () => {
  it('підписує українською', () => {
    expect([10080, 4320, 1440, 180, 60, 45, 5].map(offsetLabel)).toEqual([
      '7 днів', '3 дні', '1 день', '3 години', '1 годину', '45 хвилин', '5 хвилин',
    ])
  })
  it('знаходить найближче майбутнє нагадування', () => {
    const due = new Date('2026-12-23T21:00:00Z')
    const now = new Date('2026-12-23T20:27:51Z')
    expect(nextReminder(due, [10080, 180, 60, 28, 27], now)?.toISOString()).toBe('2026-12-23T20:32:00.000Z')
    expect(nextReminder(due, [10080, 180, 60], now)).toBeNull()
  })
  it('додає по порядку і відхиляє хибні', () => {
    expect(addOffset([180], 1440)).toEqual([1440, 180])
    expect(() => addOffset([180], 180)).toThrow(/вже є/)
    for (const bad of [4, 43201, 7.5, NaN]) expect(() => addOffset([], bad)).toThrow(/від 5 хвилин/)
  })
})
