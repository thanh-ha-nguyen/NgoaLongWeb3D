export type ToastTone = 'gold' | 'green' | 'crimson' | 'info'

export interface ToastItem {
  id: number
  text: string
  tone?: ToastTone
}

interface FloatingToastsProps {
  toasts: ToastItem[]
}

export function FloatingToasts({ toasts }: FloatingToastsProps) {
  if (toasts.length === 0) return null

  return (
    <aside className="floating-toasts" aria-live="polite" aria-label="Thông báo nhanh">
      {toasts.slice(-4).map((toast) => (
        <div key={toast.id} className={`floating-toast is-${toast.tone ?? 'info'}`} role="status">
          {toast.text}
        </div>
      ))}
    </aside>
  )
}
