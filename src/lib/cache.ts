import type { Deadline, Profile, Subject } from './types'

export interface Snapshot {
  profile: Profile | null
  subjects: Subject[]
  deadlines: Deadline[]
}

// Число змінюється разом зі структурою даних, щоб старий кеш не зламав нову версію
const PREFIX = 'dt:data:2:'

export function readCache(userId: string): Snapshot | null {
  try {
    return JSON.parse(localStorage.getItem(PREFIX + userId) ?? 'null')
  } catch {
    return null
  }
}

export function writeCache(userId: string, data: Snapshot) {
  try {
    localStorage.setItem(PREFIX + userId, JSON.stringify(data))
  } catch {
    // Немає місця: застосунок працює, просто без офлайн-копії
  }
}

export function clearCache() {
  for (const key of Object.keys(localStorage)) if (key.startsWith('dt:data:')) localStorage.removeItem(key)
}
