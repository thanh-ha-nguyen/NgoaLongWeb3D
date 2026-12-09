import { Canvas } from '@react-three/fiber'
import { useState } from 'react'
import { CitadelScene } from './scene/CitadelScene'
import { STRUCTURES } from './scene/structures'
import type { StructureId } from './scene/structures'

export default function App() {
  const [selectedId, setSelectedId] = useState<StructureId>('main-hall')
  const [autoRotate, setAutoRotate] = useState(true)
  const [resetTrigger, setResetTrigger] = useState(0)

  const selectedStructure = STRUCTURES[selectedId]

  return (
    <main className="app-shell">
      <div className="scene-viewport">
        <Canvas
          shadows
          dpr={[1, 2]}
          camera={{ position: [11.5, 9.5, 11.5], fov: 42, near: 0.1, far: 100 }}
        >
          <CitadelScene
            selectedId={selectedId}
            onSelect={setSelectedId}
            autoRotate={autoRotate}
            resetTrigger={resetTrigger}
          />
        </Canvas>
      </div>

      <div className="hud-layer">
        <header className="hud-top">
          <div className="hud-title-card">
            <h1>NgoaLongWeb3D</h1>
            <p className="hud-subtitle">
              Drag to orbit, scroll to zoom, and click any citadel structure to inspect it.
            </p>
          </div>
        </header>

        <section className="hud-bottom" aria-label="Citadel controls and structure details">
          <article className="inspector-card" aria-live="polite">
            <p className="inspector-label">{selectedStructure.category}</p>
            <h2 className="inspector-title">{selectedStructure.name}</h2>
            <p className="inspector-desc">{selectedStructure.description}</p>
          </article>

          <div className="hud-controls">
            <button
              id="toggle-autorotate-btn"
              type="button"
              className="hud-btn"
              aria-pressed={autoRotate}
              onClick={() => setAutoRotate((prev) => !prev)}
            >
              {autoRotate ? 'Auto-Rotate: On' : 'Auto-Rotate: Off'}
            </button>
            <button
              id="reset-camera-btn"
              type="button"
              className="hud-btn"
              onClick={() => setResetTrigger((prev) => prev + 1)}
            >
              Reset View
            </button>
          </div>
        </section>
      </div>
    </main>
  )
}
