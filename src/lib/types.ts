export interface Profile {
  user_id: string
  timezone: string
  timezone_auto: boolean
  reminders_enabled: boolean
  /** За скільки хвилин нагадувати */
  reminder_offsets: number[]
}

export interface Subject {
  id: string
  name: string
  color: string
}

export interface Deadline {
  id: string
  subject_id: string | null
  title: string
  due_at: string
  note: string
  url: string | null
  completed_at: string | null
  /** null: як у налаштуваннях, []: не нагадувати */
  reminder_offsets: number[] | null
}

export type DeadlineInput = Pick<Deadline, 'subject_id' | 'title' | 'due_at' | 'note' | 'url' | 'reminder_offsets'>
