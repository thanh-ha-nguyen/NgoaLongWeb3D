import { useId } from 'react'

interface SceneLoadingShellProps {
  label: string
}

export function SceneLoadingShell({ label }: SceneLoadingShellProps) {
  const labelId = useId()

  return (
    <div className="scene-loading-shell" role="status" aria-live="polite">
      <div className="scene-loading-card">
        <progress className="ng-loading-spinner" aria-labelledby={labelId} />
        <span id={labelId} className="scene-loading-text">
          {label}
        </span>
      </div>
    </div>
  )
}
