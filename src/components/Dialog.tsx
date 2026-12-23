import { useEffect, useRef, type ReactNode } from 'react'

/** Поле з атрибутом data-autofocus отримує фокус після відкриття */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('[data-autofocus="true"]')?.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <header className="dialog-top">
        <h2>{title}</h2>
        <button type="button" onClick={onClose}>
          Закрити
        </button>
      </header>
      {children}
    </dialog>
  )
}
