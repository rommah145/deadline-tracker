import { useState } from 'react'
import { addOffset, offsetLabel } from '../lib/reminders'

const UNITS: [number, string][] = [
  [1, 'хвилин'],
  [60, 'годин'],
  [1440, 'днів'],
]

interface Props {
  value: number[]
  disabled?: boolean
  onChange: (value: number[]) => void
}

export function OffsetsEditor({ value, disabled, onChange }: Props) {
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState(60)
  const [error, setError] = useState('')

  function add() {
    try {
      onChange(addOffset(value, Number(amount) * unit))
      setAmount('')
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <div className="offsets">
      {value.length === 0 && <p className="muted">Жодного нагадування.</p>}
      <ul>
        {[...value]
          .sort((a, b) => b - a)
          .map((minutes) => (
            <li key={minutes}>
              За {offsetLabel(minutes)}
              <button
                type="button"
                disabled={disabled}
                aria-label={`Прибрати: за ${offsetLabel(minutes)}`}
                onClick={() => onChange(value.filter((x) => x !== minutes))}
              >
                ×
              </button>
            </li>
          ))}
      </ul>
      <div className="offset-add">
        <input
          type="number"
          min={1}
          inputMode="numeric"
          aria-label="Скільки"
          disabled={disabled}
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== 'Enter') return
            e.preventDefault() // не надсилати форму дедлайну
            add()
          }}
        />
        <select aria-label="Одиниця часу" disabled={disabled} value={unit} onChange={(e) => setUnit(Number(e.target.value))}>
          {UNITS.map(([minutes, name]) => (
            <option key={minutes} value={minutes}>
              {name}
            </option>
          ))}
        </select>
        <button type="button" disabled={disabled || !amount} onClick={add}>
          Додати
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
