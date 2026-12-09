import { useEffect, useId, useRef } from 'react'
import type { ReactNode } from 'react'
import { getCopy } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'

interface ModalDialogProps {
  open: boolean
  title: string
  kicker?: string
  subtitle?: string
  compact?: boolean
  language?: Language
  onClose: () => void
  children: ReactNode
}

export function ModalDialog({
  open,
  title,
  kicker,
  subtitle,
  compact = false,
  language = 'vi',
  onClose,
  children,
}: ModalDialogProps) {
  const copy = getCopy(language)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const handleClose = () => {
      onClose()
    }
    dialog.addEventListener('close', handleClose)

    // Progressive fallback for browsers without native closedby="any"
    let cleanupBackdrop: (() => void) | undefined
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect()
        return (
          e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
        )
      }
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e)
      }
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close()
        }
      }
      dialog.addEventListener('pointerdown', onPointerDown)
      dialog.addEventListener('pointerup', onPointerUp)
      cleanupBackdrop = () => {
        dialog.removeEventListener('pointerdown', onPointerDown)
        dialog.removeEventListener('pointerup', onPointerUp)
      }
    }

    return () => {
      dialog.removeEventListener('close', handleClose)
      cleanupBackdrop?.()
    }
  }, [onClose])

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className={compact ? 'is-compact-dialog' : undefined}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <header className="dialog-header">
        <div>
          {kicker && <p className="dialog-kicker">{kicker}</p>}
          <h2 id={titleId} className="dialog-title">
            {title}
          </h2>
          {subtitle && <p className="dialog-subtitle">{subtitle}</p>}
        </div>
        <button
          type="button"
          className="game-btn is-compact"
          data-dialog-close="true"
          aria-label={copy.common.closeDialogAria}
          onClick={onClose}
        >
          ✕ {copy.common.close}
        </button>
      </header>
      <div className="dialog-body modal-scroll">{children}</div>
    </dialog>
  )
}
