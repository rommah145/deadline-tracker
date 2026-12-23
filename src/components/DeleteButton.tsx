import { useState } from 'react'

/** Видалення у два натискання, щоб не втратити запис випадково */
export function DeleteButton({ onDelete }: { onDelete: () => void }) {
  const [armed, setArmed] = useState(false)
  return (
    <button
      type="button"
      className="danger"
      onBlur={() => setArmed(false)}
      onClick={() => (armed ? onDelete() : setArmed(true))}
    >
      {armed ? 'Точно видалити?' : 'Видалити'}
    </button>
  )
}
