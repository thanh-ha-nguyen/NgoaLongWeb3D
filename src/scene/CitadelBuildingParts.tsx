import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Group, Mesh } from 'three'
import { BUILDINGS } from '../game/data.ts'
import { pickLocalized } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'
import type { BuildingId } from '../game/types.ts'

export function BuildingBounceGroup({
  upgradeSeq = 0,
  children,
}: {
  upgradeSeq?: number
  children: ReactNode
}) {
  const groupRef = useRef<Group>(null)
  const animStartRef = useRef<number | null>(null)
  const lastSeqRef = useRef(upgradeSeq)

  useEffect(() => {
    if (upgradeSeq > 0 && upgradeSeq !== lastSeqRef.current) {
      lastSeqRef.current = upgradeSeq
      animStartRef.current = -1
    }
  }, [upgradeSeq])

  useFrame(({ clock }) => {
    const g = groupRef.current
    if (!g) return
    if (animStartRef.current === -1) {
      animStartRef.current = clock.elapsedTime
    }
    if (animStartRef.current === null) return

    const elapsed = clock.elapsedTime - animStartRef.current
    const dur = 0.55
    if (elapsed >= dur) {
      g.scale.set(1, 1, 1)
      animStartRef.current = null
      return
    }
    const p = elapsed / dur
    const bump = Math.sin(p * Math.PI)
    g.scale.set(1 + bump * 0.06, 1 + bump * 0.16, 1 + bump * 0.06)
  })

  return <group ref={groupRef}>{children}</group>
}

export function SelectionRing({
  radius,
  active,
  hovered,
  ringSegments = 40,
}: {
  radius: number
  active: boolean
  hovered: boolean
  ringSegments?: number
}) {
  const ringRef = useRef<Mesh>(null)
  useFrame(({ clock }) => {
    if (ringRef.current && (active || hovered)) {
      const pulse = 1 + Math.sin(clock.elapsedTime * 3.5) * 0.04
      ringRef.current.scale.set(pulse, pulse, 1)
    }
  })

  if (!active && !hovered) return null

  return (
    <mesh ref={ringRef} position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[radius * 0.88, radius, ringSegments]} />
      <meshBasicMaterial
        color={active ? '#f2c86b' : '#ffe4a3'}
        transparent
        opacity={active ? 0.92 : 0.65}
      />
    </mesh>
  )
}

export function BuildingTag({
  id,
  level,
  selected,
  canUpgrade,
  height,
  language,
}: {
  id: BuildingId
  level: number
  selected: boolean
  canUpgrade: boolean
  height: number
  language: Language
}) {
  const def = BUILDINGS[id]

  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 112
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const nameText = pickLocalized(language, def.nameVi, def.nameEn)
      const lvText = language === 'vi' ? `Cấp ${level}` : `Lv.${level}`
      const upText = canUpgrade ? '▲' : ''
      const gap = 12

      let font = '600 32px "Be Vietnam Pro", system-ui, sans-serif'
      ctx.font = font
      let nameW = ctx.measureText(nameText).width
      let lvW = ctx.measureText(lvText).width
      let upW = canUpgrade ? ctx.measureText(upText).width + gap : 0
      let contentW = nameW + gap + lvW + upW

      if (contentW + 56 > 496) {
        font = '600 26px "Be Vietnam Pro", system-ui, sans-serif'
        ctx.font = font
        nameW = ctx.measureText(nameText).width
        lvW = ctx.measureText(lvText).width
        upW = canUpgrade ? ctx.measureText(upText).width + gap : 0
        contentW = nameW + gap + lvW + upW
      }

      const pillW = Math.min(496, contentW + 56)
      const pillH = 74
      const pillX = (canvas.width - pillW) / 2
      const pillY = (canvas.height - pillH) / 2

      ctx.beginPath()
      ctx.roundRect(pillX, pillY, pillW, pillH, pillH / 2)
      ctx.fillStyle = selected ? 'rgba(150, 42, 33, 0.94)' : 'rgba(15, 22, 21, 0.88)'
      ctx.fill()
      ctx.lineWidth = 4
      ctx.strokeStyle = selected ? '#f4d68c' : 'rgba(216, 174, 92, 0.78)'
      ctx.stroke()

      ctx.font = font
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      let cursorX = (canvas.width - contentW) / 2
      const textY = canvas.height / 2 + 1

      ctx.fillStyle = '#f5efe2'
      ctx.fillText(nameText, cursorX, textY)
      cursorX += nameW + gap

      ctx.fillStyle = '#f4d68c'
      ctx.fillText(lvText, cursorX, textY)
      cursorX += lvW + gap

      if (canUpgrade) {
        ctx.fillStyle = '#6ee79c'
        ctx.fillText(upText, cursorX, textY)
      }
    }

    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }, [def.nameEn, def.nameVi, language, level, selected, canUpgrade])

  useEffect(() => {
    return () => {
      texture.dispose()
    }
  }, [texture])

  return (
    <sprite position={[0, height, 0]} scale={[3.4, 0.75, 1]} renderOrder={50}>
      <spriteMaterial map={texture} transparent depthTest={false} />
    </sprite>
  )
}
