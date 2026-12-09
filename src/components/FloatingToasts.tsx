import { getCopy } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'

export type ToastTone = 'gold' | 'green' | 'crimson' | 'info'

export interface ToastItem {
  id: number
  text: string
  tone?: ToastTone
}

interface FloatingToastsProps {
  toasts: ToastItem[]
  language?: Language
}

export function FloatingToasts({ toasts, language = 'vi' }: FloatingToastsProps) {
  if (toasts.length === 0) return null
  const copy = getCopy(language)

  return (
    <aside className="floating-toasts" aria-live="polite" aria-label={copy.toastsAria}>
      {toasts.slice(-4).map((toast) => (
        <div key={toast.id} className={`floating-toast is-${toast.tone ?? 'info'}`} role="status">
          {toast.text}
        </div>
      ))}
    </aside>
  )
}
