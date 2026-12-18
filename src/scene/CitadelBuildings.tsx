import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Group, Mesh } from 'three'
import { BUILDINGS, getBuildingTier } from '../game/data.ts'
import { pickLocalized } from '../game/i18n.ts'
import type { GraphicsQuality, Language } from '../game/settings.ts'
import type { BuildingId } from '../game/types.ts'
import {
  BUILDING_POSITIONS,
  CITADEL_AXIS_ROTATION_Y,
  WORKSHOP_LANDMARK_POS,
} from './citadelLayout.ts'
import { getLodProfile } from './lod.ts'
import { getProceduralTextures } from './textures.ts'

export interface InteractiveBuildingProps {
  id: BuildingId
  level: number
  selected: boolean
  canUpgrade: boolean
  graphics?: GraphicsQuality
  useTextures?: boolean
  upgradeSeq?: number
  language?: Language
  onSelect: (id: BuildingId) => void
}

function resolveBuildingTextures(graphics: GraphicsQuality, useTextures: boolean) {
  const lod = getLodProfile(graphics)
  const textures = useTextures && lod.textureSize > 0 ? getProceduralTextures(graphics) : null
  const texKey = textures ? `tex-${lod.textureSize}` : 'flat'
  return { lod, textures, texKey }
}

function BuildingBounceGroup({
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

function SelectionRing({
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

function BuildingTag({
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

function CobaltHipRoof({
  width,
  depth,
  height,
  y,
  highlighted,
  graphics = 'high',
  useTextures = true,
  roofTexture = 'cobalt',
  eaveColor = '#e6d8bd',
  roofColor = '#1f4f8c',
  roofHighlight = '#2c6bb8',
}: {
  width: number
  depth: number
  height: number
  y: number
  highlighted: boolean
  graphics?: GraphicsQuality
  useTextures?: boolean
  roofTexture?: 'cobalt' | 'ochre'
  eaveColor?: string
  roofColor?: string
  roofHighlight?: string
}) {
  const color = highlighted ? roofHighlight : roofColor
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const map = textures
    ? roofTexture === 'ochre'
      ? textures.ochreRoof
      : textures.cobaltRoof
    : undefined

  return (
    <group position={[0, y, 0]}>
      {/* Upturned cream/stone eave skirt */}
      {lod.showBuildingTrims && (
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.04, 0]}>
          <boxGeometry args={[width + 0.14, 0.08, depth + 0.14]} />
          <meshStandardMaterial color={eaveColor} roughness={0.75} />
        </mesh>
      )}
      {/* Main sloped hip roof */}
      <mesh castShadow position={[0, height * 0.5 + 0.06, 0]} rotation={[0, Math.PI / 4, 0]}>
        <coneGeometry args={[Math.max(width, depth) * 0.72, height, 4]} />
        <meshStandardMaterial key={texKey} color={color} map={map} roughness={0.58} />
      </mesh>
      {/* Ridge beam */}
      {lod.showBuildingTrims && (
        <mesh castShadow={lod.castShadowsOnProps} position={[0, height + 0.06, 0]}>
          <boxGeometry args={[width * 0.52, 0.1, 0.16]} />
          <meshStandardMaterial color="#e7cf98" roughness={0.55} />
        </mesh>
      )}
    </group>
  )
}

function RedBanner({
  position,
  color = '#b22c24',
  height = 1.15,
  cylinderSegments = 12,
  sphereSegments = 12,
  castShadows = true,
}: {
  position: [number, number, number]
  color?: string
  height?: number
  cylinderSegments?: number
  sphereSegments?: number
  castShadows?: boolean
}) {
  const flagRef = useRef<Mesh>(null)
  const poleSegments = Math.max(4, Math.floor(cylinderSegments * 0.55))
  useFrame(({ clock }) => {
    if (flagRef.current) {
      flagRef.current.rotation.y =
        Math.sin(clock.elapsedTime * 2.4 + position[0] + position[2]) * 0.22
    }
  })

  return (
    <group position={position}>
      <mesh castShadow={castShadows} position={[0, height * 0.5, 0]}>
        <cylinderGeometry args={[0.025, 0.032, height, poleSegments]} />
        <meshStandardMaterial color="#593c23" roughness={0.85} />
      </mesh>
      <mesh ref={flagRef} castShadow={castShadows} position={[0.18, height * 0.78, 0]}>
        <boxGeometry args={[0.34, 0.26, 0.025]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      <mesh position={[0, height + 0.04, 0]}>
        <sphereGeometry args={[0.045, sphereSegments, sphereSegments]} />
        <meshStandardMaterial color="#e4ba64" metalness={0.65} roughness={0.3} />
      </mesh>
    </group>
  )
}

export function MainHallBuilding({
  id,
  level,
  selected,
  canUpgrade,
  graphics = 'high',
  useTextures = true,
  upgradeSeq = 0,
  language = 'vi',
  onSelect,
}: InteractiveBuildingProps) {
  const [hovered, setHovered] = useState(false)
  const tier = getBuildingTier(level)
  const highlighted = selected || hovered
  const pos = BUILDING_POSITIONS[id]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const pillarSegments = Math.max(5, Math.floor(lod.cylinderSegments * 0.67))

  return (
    <group
      position={pos}
      rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      <SelectionRing
        radius={2.6}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Imperial terraced white stone plinth */}
        <mesh castShadow receiveShadow position={[0, 0.2, 0]}>
          <boxGeometry args={[3.9, 0.4, 2.8]} />
          <meshStandardMaterial
            key={texKey}
            color="#d8d2c6"
            map={textures?.stoneMasonry}
            roughness={0.85}
          />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} receiveShadow position={[0, 0.46, 0]}>
          <boxGeometry args={[3.4, 0.16, 2.35]} />
          <meshStandardMaterial
            key={texKey}
            color="#c8c1b3"
            map={textures?.stoneMasonry}
            roughness={0.82}
          />
        </mesh>

        {/* Crimson ground-floor palace body & pillars */}
        <mesh castShadow receiveShadow position={[0, 1.05, 0]}>
          <boxGeometry args={[2.85, 1.05, 1.85]} />
          <meshStandardMaterial
            key={texKey}
            color={highlighted ? '#b3342b' : '#962b23'}
            map={textures?.crimsonWood}
            roughness={0.72}
          />
        </mesh>
        {lod.showBuildingTrims &&
          [-1.25, -0.45, 0.45, 1.25].map((px) => (
            <mesh key={px} castShadow={lod.castShadowsOnProps} position={[px, 1.05, 0.96]}>
              <cylinderGeometry args={[0.06, 0.065, 1.05, pillarSegments]} />
              <meshStandardMaterial color="#b93228" roughness={0.65} />
            </mesh>
          ))}

        {/* Lower sweeping cobalt-blue roof */}
        <CobaltHipRoof
          width={3.4}
          depth={2.35}
          height={0.78}
          y={1.58}
          highlighted={highlighted}
          graphics={graphics}
          useTextures={useTextures}
        />

        {/* Upper palace tier */}
        {lod.showBuildingTrims && (
          <>
            <mesh castShadow position={[0, 2.32, 0]}>
              <boxGeometry args={[1.9, 0.65, 1.25]} />
              <meshStandardMaterial
                key={texKey}
                color={highlighted ? '#b3342b' : '#962b23'}
                map={textures?.crimsonWood}
                roughness={0.72}
              />
            </mesh>
            <CobaltHipRoof
              width={2.45}
              depth={1.7}
              height={0.75}
              y={2.65}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
            />
          </>
        )}

        {/* Golden ridge finials */}
        {lod.showBuildingFineProps && (
          <>
            <mesh position={[-0.58, 3.55, 0]}>
              <sphereGeometry args={[0.09, lod.sphereSegments, lod.sphereSegments]} />
              <meshStandardMaterial color="#eab956" metalness={0.7} roughness={0.25} />
            </mesh>
            <mesh position={[0.58, 3.55, 0]}>
              <sphereGeometry args={[0.09, lod.sphereSegments, lod.sphereSegments]} />
              <meshStandardMaterial color="#eab956" metalness={0.7} roughness={0.25} />
            </mesh>
            {tier >= 2 && (
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 3.68, 0]}>
                <coneGeometry args={[0.14, 0.42, pillarSegments]} />
                <meshStandardMaterial color="#f0c769" metalness={0.75} roughness={0.22} />
              </mesh>
            )}
            {tier >= 3 && (
              <>
                <RedBanner
                  position={[-1.75, 0.4, 1.15]}
                  height={1.4}
                  cylinderSegments={lod.cylinderSegments}
                  sphereSegments={lod.sphereSegments}
                  castShadows={lod.castShadowsOnProps}
                />
                <RedBanner
                  position={[1.75, 0.4, 1.15]}
                  height={1.4}
                  cylinderSegments={lod.cylinderSegments}
                  sphereSegments={lod.sphereSegments}
                  castShadows={lod.castShadowsOnProps}
                />
              </>
            )}
          </>
        )}

        {/* Long red-carpeted ceremonial staircase descending to courtyard */}
        <group position={[0, -0.35, 2.15]} rotation={[0.42, 0, 0]}>
          <mesh receiveShadow castShadow>
            <boxGeometry args={[1.05, 0.22, 2.1]} />
            <meshStandardMaterial color="#d2cbc0" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.12, 0]}>
            <boxGeometry args={[0.58, 0.03, 2.08]} />
            <meshStandardMaterial color="#b32a24" roughness={0.75} />
          </mesh>
        </group>
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={lod.showBuildingTrims ? 4.15 : 3.2}
        language={language}
      />
    </group>
  )
}

export function StrategyHallBuilding({
  id,
  level,
  selected,
  canUpgrade,
  graphics = 'high',
  useTextures = true,
  upgradeSeq = 0,
  language = 'vi',
  onSelect,
}: InteractiveBuildingProps) {
  const [hovered, setHovered] = useState(false)
  const tier = getBuildingTier(level)
  const highlighted = selected || hovered
  const pos = BUILDING_POSITIONS[id]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const medallionSegments = Math.max(10, Math.round(lod.ringSegments * 0.6))

  return (
    <group
      position={pos}
      rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      <SelectionRing
        radius={2.15}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Stone balustrade terrace */}
        <mesh castShadow receiveShadow position={[0, 0.18, 0]}>
          <boxGeometry args={[2.8, 0.36, 2.4]} />
          <meshStandardMaterial
            key={texKey}
            color="#dad4c8"
            map={textures?.stoneMasonry}
            roughness={0.84}
          />
        </mesh>
        {/* Circular plaza medallion in front */}
        {lod.showBuildingTrims && (
          <mesh receiveShadow position={[0, 0.04, 1.75]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.72, medallionSegments]} />
            <meshStandardMaterial color="#dfd8cb" roughness={0.85} />
          </mesh>
        )}
        {/* Red carpet front stairs */}
        <mesh position={[0, 0.14, 1.32]} rotation={[0.45, 0, 0]}>
          <boxGeometry args={[0.56, 0.12, 0.72]} />
          <meshStandardMaterial color="#b62e26" roughness={0.75} />
        </mesh>

        {/* Symmetrical crimson pavilion */}
        <mesh castShadow receiveShadow position={[0, 0.76, 0]}>
          <boxGeometry args={[2.0, 0.82, 1.65]} />
          <meshStandardMaterial
            key={texKey}
            color={highlighted ? '#b3342b' : '#962b23'}
            map={textures?.crimsonWood}
            roughness={0.74}
          />
        </mesh>
        <CobaltHipRoof
          width={2.48}
          depth={2.05}
          height={0.62}
          y={1.18}
          highlighted={highlighted}
          graphics={graphics}
          useTextures={useTextures}
        />

        {/* Upper story */}
        {lod.showBuildingTrims && (
          <>
            <mesh castShadow position={[0, 1.78, 0]}>
              <boxGeometry args={[1.3, 0.56, 1.05]} />
              <meshStandardMaterial
                key={texKey}
                color={highlighted ? '#b3342b' : '#962b23'}
                map={textures?.crimsonWood}
                roughness={0.72}
              />
            </mesh>
            <CobaltHipRoof
              width={1.75}
              depth={1.45}
              height={0.65}
              y={2.06}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
            />
          </>
        )}

        {/* Golden roof finial & flanking urn pillars */}
        {lod.showBuildingFineProps && (
          <>
            <mesh position={[0, 2.84, 0]}>
              <sphereGeometry args={[0.11, lod.sphereSegments, lod.sphereSegments]} />
              <meshStandardMaterial color="#eab856" metalness={0.72} roughness={0.25} />
            </mesh>

            {[-1.18, 1.18].map((x) => (
              <group key={x} position={[x, 0.36, 1.02]}>
                <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.28, 0]}>
                  <cylinderGeometry args={[0.11, 0.14, 0.56, lod.cylinderSegments]} />
                  <meshStandardMaterial color="#cfc8bc" roughness={0.8} />
                </mesh>
                <mesh position={[0, 0.6, 0]}>
                  <sphereGeometry args={[0.1, lod.sphereSegments, lod.sphereSegments]} />
                  <meshStandardMaterial color={tier >= 2 ? '#eab856' : '#c98838'} roughness={0.4} />
                </mesh>
              </group>
            ))}
            {tier >= 3 && (
              <RedBanner
                position={[0, 0.36, 1.25]}
                color="#d4982c"
                height={1.25}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
            )}
          </>
        )}
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={lod.showBuildingTrims ? 3.45 : 2.6}
        language={language}
      />
    </group>
  )
}

export function TrainingGroundBuilding({
  id,
  level,
  selected,
  canUpgrade,
  graphics = 'high',
  useTextures = true,
  upgradeSeq = 0,
  language = 'vi',
  onSelect,
}: InteractiveBuildingProps) {
  const [hovered, setHovered] = useState(false)
  const tier = getBuildingTier(level)
  const highlighted = selected || hovered
  const pos = BUILDING_POSITIONS[id]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)

  return (
    <group
      position={pos}
      rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      <SelectionRing
        radius={2.2}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Sandy sparring pit platform */}
        <mesh castShadow receiveShadow position={[0, 0.12, 0]}>
          <boxGeometry args={[3.1, 0.24, 2.5]} />
          <meshStandardMaterial color="#c9a56e" roughness={0.92} />
        </mesh>
        {lod.showBuildingTrims && (
          <mesh receiveShadow position={[0, 0.25, 0.15]}>
            <boxGeometry args={[2.3, 0.04, 1.55]} />
            <meshStandardMaterial color="#d8ba84" roughness={0.95} />
          </mesh>
        )}

        {/* Low palisade perimeter */}
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.42, -1.18]}>
          <boxGeometry args={[3.0, 0.38, 0.14]} />
          <meshStandardMaterial
            key={texKey}
            color="#875d34"
            map={textures?.timberPlank}
            roughness={0.86}
          />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} position={[-1.44, 0.42, 0]}>
          <boxGeometry args={[0.14, 0.38, 2.4]} />
          <meshStandardMaterial color="#875d34" roughness={0.86} />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} position={[1.44, 0.42, 0]}>
          <boxGeometry args={[0.14, 0.38, 2.4]} />
          <meshStandardMaterial color="#875d34" roughness={0.86} />
        </mesh>

        {/* Central ochre-roofed command stand */}
        <mesh castShadow receiveShadow position={[0, 0.72, -0.58]}>
          <boxGeometry args={[1.45, 0.92, 0.95]} />
          <meshStandardMaterial
            key={texKey}
            color={highlighted ? '#b9894b' : '#9c723b'}
            map={textures?.timberPlank}
            roughness={0.8}
          />
        </mesh>
        <CobaltHipRoof
          width={1.75}
          depth={1.25}
          height={0.58}
          y={1.18}
          highlighted={highlighted}
          graphics={graphics}
          useTextures={useTextures}
          roofTexture="ochre"
          roofColor="#b88435"
          roofHighlight="#d69c42"
          eaveColor="#dfd0ae"
        />
        {tier >= 2 && lod.showBuildingTrims && (
          <CobaltHipRoof
            width={1.15}
            depth={0.85}
            height={0.42}
            y={1.65}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
            roofTexture="ochre"
            roofColor="#b88435"
            roofHighlight="#d69c42"
          />
        )}

        {/* Twin opposite square wooden watchtowers */}
        {[
          [-1.18, -0.88],
          [1.18, 0.88],
        ].map(([tx, tz], idx) => (
          <group key={idx} position={[tx, 0.24, tz]}>
            <mesh castShadow position={[0, 0.78, 0]}>
              <boxGeometry args={[0.62, 1.56, 0.62]} />
              <meshStandardMaterial
                key={texKey}
                color={highlighted ? '#aa7c42' : '#8d6433'}
                map={textures?.timberPlank}
                roughness={0.84}
              />
            </mesh>
            <CobaltHipRoof
              width={0.82}
              depth={0.82}
              height={0.42}
              y={1.55}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
              roofTexture="ochre"
              roofColor="#b88435"
              roofHighlight="#d69c42"
            />
            {lod.showBuildingFineProps && (
              <RedBanner
                position={[0, 1.92, 0]}
                height={0.55}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
            )}
          </group>
        ))}

        {/* Red war drum on front stand */}
        {lod.showBuildingTrims && (
          <group position={[-0.78, 0.26, 0.78]}>
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.16, 0]}>
              <boxGeometry args={[0.38, 0.18, 0.24]} />
              <meshStandardMaterial color="#5c391f" roughness={0.85} />
            </mesh>
            <mesh
              castShadow={lod.castShadowsOnProps}
              position={[0, 0.34, 0]}
              rotation={[0, 0, Math.PI / 2]}
            >
              <cylinderGeometry args={[0.18, 0.18, 0.32, lod.cylinderSegments]} />
              <meshStandardMaterial color="#aa2a23" roughness={0.68} />
            </mesh>
          </group>
        )}

        {tier >= 3 && lod.showBuildingFineProps && (
          <RedBanner
            position={[0.4, 0.25, 0.95]}
            height={1.1}
            cylinderSegments={lod.cylinderSegments}
            sphereSegments={lod.sphereSegments}
            castShadows={lod.castShadowsOnProps}
          />
        )}
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={3.05}
        language={language}
      />
    </group>
  )
}

export function BarracksBuilding({
  id,
  level,
  selected,
  canUpgrade,
  graphics = 'high',
  useTextures = true,
  upgradeSeq = 0,
  language = 'vi',
  onSelect,
}: InteractiveBuildingProps) {
  const [hovered, setHovered] = useState(false)
  const tier = getBuildingTier(level)
  const highlighted = selected || hovered
  const pos = BUILDING_POSITIONS[id]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)

  const huts: Array<[number, number, number]> = [
    [-0.5, -0.45, 0.95],
    [0.58, -0.45, 0.95],
    [-0.45, 0.48, 0.9],
    [0.58, 0.48, 1.0],
  ]

  return (
    <group
      position={pos}
      rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      <SelectionRing
        radius={2.05}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Dirt camp ground */}
        <mesh castShadow receiveShadow position={[0, 0.09, 0]}>
          <boxGeometry args={[2.75, 0.18, 2.35]} />
          <meshStandardMaterial color="#a68557" roughness={0.94} />
        </mesh>

        {/* Front-left timber palisade wall with spear banners */}
        <mesh castShadow={lod.castShadowsOnProps} position={[-1.25, 0.38, 0]}>
          <boxGeometry args={[0.16, 0.56, 2.2]} />
          <meshStandardMaterial color="#734f2c" roughness={0.86} />
        </mesh>
        <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.38, 1.08]}>
          <boxGeometry args={[2.6, 0.56, 0.16]} />
          <meshStandardMaterial color="#734f2c" roughness={0.86} />
        </mesh>
        {lod.showBuildingFineProps &&
          [-0.85, -0.25, 0.35, 0.9].map((bx) => (
            <RedBanner
              key={bx}
              position={[bx, 0.25, 1.08]}
              height={0.95}
              cylinderSegments={lod.cylinderSegments}
              sphereSegments={lod.sphereSegments}
              castShadows={lod.castShadowsOnProps}
            />
          ))}

        {/* 4 clustered cobalt-blue-roofed camp huts */}
        {huts.map(([hx, hz, scale], idx) => (
          <group key={idx} position={[hx, 0.18, hz]} scale={[scale, scale, scale]}>
            <mesh castShadow position={[0, 0.32, 0]}>
              <boxGeometry args={[0.82, 0.64, 0.72]} />
              <meshStandardMaterial
                key={texKey}
                color={highlighted ? '#9c6e40' : '#805731'}
                map={textures?.timberPlank}
                roughness={0.84}
              />
            </mesh>
            <CobaltHipRoof
              width={1.04}
              depth={0.92}
              height={0.44}
              y={0.64}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
            />
          </group>
        ))}

        {tier >= 2 && lod.showBuildingFineProps && (
          <RedBanner
            position={[-1.2, 0.55, -0.7]}
            height={1.1}
            cylinderSegments={lod.cylinderSegments}
            sphereSegments={lod.sphereSegments}
            castShadows={lod.castShadowsOnProps}
          />
        )}
        {tier >= 3 && lod.showBuildingFineProps && (
          <mesh castShadow={lod.castShadowsOnProps} position={[0.58, 1.38, 0.48]}>
            <sphereGeometry args={[0.1, lod.sphereSegments, lod.sphereSegments]} />
            <meshStandardMaterial color="#eab956" metalness={0.7} roughness={0.25} />
          </mesh>
        )}
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={2.35}
        language={language}
      />
    </group>
  )
}

export function ArmoryBuilding({
  id,
  level,
  selected,
  canUpgrade,
  graphics = 'high',
  useTextures = true,
  upgradeSeq = 0,
  language = 'vi',
  onSelect,
}: InteractiveBuildingProps) {
  const [hovered, setHovered] = useState(false)
  const tier = getBuildingTier(level)
  const highlighted = selected || hovered
  const pos = BUILDING_POSITIONS[id]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const poleSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))

  return (
    <group
      position={pos}
      rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      <SelectionRing
        radius={2.0}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Stone courtyard */}
        <mesh castShadow receiveShadow position={[0, 0.1, 0]}>
          <boxGeometry args={[2.7, 0.2, 2.25]} />
          <meshStandardMaterial
            key={texKey}
            color="#ccc3b3"
            map={textures?.stoneMasonry}
            roughness={0.88}
          />
        </mesh>

        {/* Main taller wing (left) */}
        <group position={[-0.45, 0.2, -0.35]}>
          <mesh castShadow position={[0, 0.48, 0]}>
            <boxGeometry args={[1.45, 0.96, 1.15]} />
            <meshStandardMaterial
              key={texKey}
              color={highlighted ? '#aa342b' : '#8d2a22'}
              map={textures?.crimsonWood}
              roughness={0.76}
            />
          </mesh>
          <CobaltHipRoof
            width={1.82}
            depth={1.45}
            height={0.58}
            y={0.96}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
          />
          {tier >= 2 && lod.showBuildingTrims && (
            <CobaltHipRoof
              width={1.2}
              depth={0.95}
              height={0.44}
              y={1.42}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
            />
          )}
        </group>

        {/* Lower L-wing (right) */}
        <group position={[0.68, 0.2, 0.15]}>
          <mesh castShadow position={[0, 0.34, 0]}>
            <boxGeometry args={[1.05, 0.68, 1.15]} />
            <meshStandardMaterial
              key={texKey}
              color="#754c29"
              map={textures?.timberPlank}
              roughness={0.82}
            />
          </mesh>
          <CobaltHipRoof
            width={1.32}
            depth={1.4}
            height={0.46}
            y={0.68}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
          />
        </group>

        {/* Red-and-gold striped circular umbrella over outdoor counter */}
        <group position={[0.58, 0.2, 0.92]}>
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.2, 0]}>
            <boxGeometry args={[0.52, 0.28, 0.36]} />
            <meshStandardMaterial color="#7b522c" roughness={0.85} />
          </mesh>
          {lod.showBuildingTrims && (
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.55, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.72, poleSegments]} />
              <meshStandardMaterial color="#593c23" roughness={0.85} />
            </mesh>
          )}
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.92, 0]}>
            <coneGeometry args={[0.48, 0.24, lod.cylinderSegments]} />
            <meshStandardMaterial color="#c4382b" roughness={0.68} />
          </mesh>
          {lod.showBuildingTrims && (
            <mesh position={[0, 0.85, 0]}>
              <cylinderGeometry args={[0.46, 0.48, 0.06, lod.cylinderSegments]} />
              <meshStandardMaterial color="#e6ba5b" roughness={0.65} />
            </mesh>
          )}
        </group>

        {/* Red-carpeted shop entrance */}
        {lod.showBuildingTrims && (
          <mesh position={[-0.45, 0.22, 0.42]}>
            <boxGeometry args={[0.42, 0.06, 0.42]} />
            <meshStandardMaterial color="#b32a24" roughness={0.78} />
          </mesh>
        )}
        {tier >= 3 && lod.showBuildingFineProps && (
          <RedBanner
            position={[-1.12, 0.2, 0.78]}
            color="#e0ae49"
            height={1.05}
            cylinderSegments={lod.cylinderSegments}
            sphereSegments={lod.sphereSegments}
            castShadows={lod.castShadowsOnProps}
          />
        )}
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={2.55}
        language={language}
      />
    </group>
  )
}

export function MarketBuilding({
  id,
  level,
  selected,
  canUpgrade,
  graphics = 'high',
  useTextures = true,
  upgradeSeq = 0,
  language = 'vi',
  onSelect,
}: InteractiveBuildingProps) {
  const [hovered, setHovered] = useState(false)
  const tier = getBuildingTier(level)
  const highlighted = selected || hovered
  const pos = BUILDING_POSITIONS[id]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const poleSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))

  return (
    <group
      position={pos}
      rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      <SelectionRing
        radius={2.05}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Warm cobbled market yard */}
        <mesh castShadow receiveShadow position={[0, 0.1, 0]}>
          <boxGeometry args={[2.75, 0.2, 2.3]} />
          <meshStandardMaterial
            key={texKey}
            color="#c9b48d"
            map={textures?.stoneMasonry}
            roughness={0.9}
          />
        </mesh>

        {/* Main straw-brown market hall */}
        <group position={[0.1, 0.2, -0.18]}>
          <mesh castShadow position={[0, 0.38, 0]}>
            <boxGeometry args={[1.55, 0.76, 1.2]} />
            <meshStandardMaterial
              key={texKey}
              color={highlighted ? '#a87842' : '#8b6133'}
              map={textures?.timberPlank}
              roughness={0.84}
            />
          </mesh>
          <CobaltHipRoof
            width={1.98}
            depth={1.65}
            height={0.62}
            y={0.76}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
            roofTexture="ochre"
            roofColor="#b8843f"
            roofHighlight="#d69c4c"
            eaveColor="#e8d4a2"
          />
          {tier >= 2 && lod.showBuildingTrims && (
            <CobaltHipRoof
              width={1.2}
              depth={0.95}
              height={0.44}
              y={1.25}
              highlighted={highlighted}
              graphics={graphics}
              useTextures={useTextures}
              roofTexture="ochre"
              roofColor="#b8843f"
              roofHighlight="#d69c4c"
            />
          )}
        </group>

        {/* Blue-and-white striped market umbrella (left) */}
        <group position={[-0.88, 0.2, -0.15]}>
          {lod.showBuildingTrims && (
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.35, 0]}>
              <cylinderGeometry args={[0.025, 0.03, 0.7, poleSegments]} />
              <meshStandardMaterial color="#593c23" roughness={0.85} />
            </mesh>
          )}
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.72, 0]}>
            <coneGeometry args={[0.44, 0.22, lod.cylinderSegments]} />
            <meshStandardMaterial color="#2d6cb5" roughness={0.68} />
          </mesh>
          {lod.showBuildingTrims && (
            <mesh position={[0, 0.66, 0]}>
              <cylinderGeometry args={[0.42, 0.44, 0.05, lod.cylinderSegments]} />
              <meshStandardMaterial color="#eef4fa" roughness={0.7} />
            </mesh>
          )}
        </group>

        {/* Green-roofed wooden stall (front-left) */}
        <group position={[-0.65, 0.2, 0.75]}>
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.22, 0]}>
            <boxGeometry args={[0.56, 0.36, 0.42]} />
            <meshStandardMaterial color="#7b552c" roughness={0.85} />
          </mesh>
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.48, 0]}>
            <boxGeometry args={[0.64, 0.14, 0.5]} />
            <meshStandardMaterial color="#428546" roughness={0.72} />
          </mesh>
        </group>

        {/* Red-striped awning & grain sacks (front-right) */}
        <group position={[0.72, 0.2, 0.74]}>
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.22, 0]}>
            <boxGeometry args={[0.62, 0.34, 0.44]} />
            <meshStandardMaterial color="#7b552c" roughness={0.85} />
          </mesh>
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.46, 0]}>
            <boxGeometry args={[0.7, 0.12, 0.52]} />
            <meshStandardMaterial color="#bf3b2e" roughness={0.72} />
          </mesh>
        </group>

        {/* Grain sacks cluster */}
        {lod.showBuildingFineProps && (
          <>
            {[-0.08, 0.14].map((gx, i) => (
              <mesh key={i} castShadow={lod.castShadowsOnProps} position={[gx, 0.32, 0.75]}>
                <sphereGeometry args={[0.16, lod.sphereSegments, lod.sphereSegments]} />
                <meshStandardMaterial color="#d8bd7c" roughness={0.9} />
              </mesh>
            ))}
            {tier >= 3 && (
              <RedBanner
                position={[1.05, 0.2, -0.68]}
                color="#e2b453"
                height={1.05}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
            )}
          </>
        )}
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={2.45}
        language={language}
      />
    </group>
  )
}

export function TavernBuilding({
  id,
  level,
  selected,
  canUpgrade,
  graphics = 'high',
  useTextures = true,
  upgradeSeq = 0,
  language = 'vi',
  onSelect,
}: InteractiveBuildingProps) {
  const [hovered, setHovered] = useState(false)
  const tier = getBuildingTier(level)
  const highlighted = selected || hovered
  const pos = BUILDING_POSITIONS[id]
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const pillarSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))

  const signTexture = useMemo(() => {
    if (
      !lod.showBuildingTrims ||
      !useTextures ||
      lod.textureSize === 0 ||
      typeof document === 'undefined'
    ) {
      return null
    }
    const w = lod.textureSize >= 256 ? 256 : 128
    const h = lod.textureSize >= 256 ? 128 : 64
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const scale = w / 256
      ctx.fillStyle = '#2d1310'
      ctx.fillRect(0, 0, w, h)

      ctx.strokeStyle = '#e2b75b'
      ctx.lineWidth = Math.max(2, Math.round(6 * scale))
      ctx.strokeRect(5 * scale, 5 * scale, w - 10 * scale, h - 10 * scale)

      ctx.strokeStyle = '#9c6d27'
      ctx.lineWidth = Math.max(1, Math.round(2 * scale))
      ctx.strokeRect(12 * scale, 12 * scale, w - 24 * scale, h - 24 * scale)

      ctx.fillStyle = '#c93a2b'
      for (const cx of [34 * scale, w - 34 * scale]) {
        ctx.beginPath()
        ctx.arc(cx, h / 2, Math.max(4, 9 * scale), 0, Math.PI * 2)
        ctx.fill()
      }

      ctx.font = `700 ${Math.round(58 * scale)}px "Noto Serif", Georgia, serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = 'rgba(15, 6, 4, 0.85)'
      ctx.fillText('TỬU', w / 2 + 2 * scale, h / 2 + 4 * scale)
      ctx.fillStyle = '#ffe9a6'
      ctx.fillText('TỬU', w / 2, h / 2 + 2 * scale)
    }

    const tex = new CanvasTexture(canvas)
    tex.colorSpace = SRGBColorSpace
    tex.needsUpdate = true
    return tex
  }, [lod.showBuildingTrims, lod.textureSize, useTextures])

  useEffect(() => {
    return () => {
      signTexture?.dispose()
    }
  }, [signTexture])

  return (
    <group
      position={pos}
      rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        setHovered(true)
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        setHovered(false)
        document.body.style.cursor = 'auto'
      }}
    >
      <SelectionRing
        radius={1.95}
        active={selected}
        hovered={hovered}
        ringSegments={lod.ringSegments}
      />

      <BuildingBounceGroup upgradeSeq={upgradeSeq}>
        {/* Warm stone courtyard plinth (bottom flush at terrain y = 0.20) */}
        <mesh castShadow receiveShadow position={[0, 0.08, 0]}>
          <boxGeometry args={[2.45, 0.22, 2.05]} />
          <meshStandardMaterial
            key={texKey}
            color="#cfc3ad"
            map={textures?.stoneMasonry}
            roughness={0.86}
          />
        </mesh>

        {/* Main 2-tier crimson-and-timber tavern pavilion */}
        <group position={[0.08, 0.19, -0.22]}>
          {/* Ground-floor crimson lacquer inn hall */}
          <mesh castShadow receiveShadow position={[0, 0.41, 0]}>
            <boxGeometry args={[1.64, 0.82, 1.18]} />
            <meshStandardMaterial
              key={texKey}
              color={highlighted ? '#b3342b' : '#962b23'}
              map={textures?.crimsonWood}
              roughness={0.74}
            />
          </mesh>

          {/* Primary Tier-1 upturned ochre hip roof */}
          <CobaltHipRoof
            width={2.04}
            depth={1.54}
            height={0.56}
            y={0.82}
            highlighted={highlighted}
            graphics={graphics}
            useTextures={useTextures}
            roofTexture="ochre"
            roofColor="#b8843f"
            roofHighlight="#d69c4c"
            eaveColor="#e8d4a2"
          />

          {/* Architectural trims & Tier-2 upper inn story (High & Medium) */}
          {lod.showBuildingTrims && (
            <>
              {/* Front timber veranda columns */}
              {[-0.76, -0.34, 0.34, 0.76].map((px) => (
                <mesh key={px} castShadow={lod.castShadowsOnProps} position={[px, 0.41, 0.62]}>
                  <cylinderGeometry args={[0.045, 0.05, 0.82, pillarSegments]} />
                  <meshStandardMaterial color="#6b4423" roughness={0.82} />
                </mesh>
              ))}

              {/* Warm lit inn doorway & side window */}
              <mesh position={[0, 0.35, 0.588]}>
                <boxGeometry args={[0.58, 0.68, 0.025]} />
                <meshStandardMaterial color="#4a2b16" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.34, 0.598]}>
                <boxGeometry args={[0.48, 0.62, 0.025]} />
                <meshStandardMaterial
                  color="#e8aa4d"
                  emissive="#c96b1f"
                  emissiveIntensity={0.4}
                  roughness={0.55}
                />
              </mesh>
              <mesh position={[-0.825, 0.45, 0.02]}>
                <boxGeometry args={[0.03, 0.34, 0.44]} />
                <meshStandardMaterial
                  color="#e8aa4d"
                  emissive="#c96b1f"
                  emissiveIntensity={0.35}
                  roughness={0.55}
                />
              </mesh>

              {/* Cobalt-glazed porch awning trim */}
              <mesh
                castShadow={lod.castShadowsOnProps}
                position={[0, 0.68, 0.7]}
                rotation={[0.3, 0, 0]}
              >
                <boxGeometry args={[0.96, 0.05, 0.28]} />
                <meshStandardMaterial
                  key={texKey}
                  color={highlighted ? '#2c6bb8' : '#25548d'}
                  map={textures?.cobaltRoof}
                  roughness={0.62}
                />
              </mesh>

              {/* Tier-2 timber balcony waistband & upper crimson loft */}
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 1.14, 0]}>
                <boxGeometry args={[1.18, 0.09, 0.9]} />
                <meshStandardMaterial
                  key={texKey}
                  color="#6b4423"
                  map={textures?.timberPlank}
                  roughness={0.82}
                />
              </mesh>
              <mesh castShadow receiveShadow position={[0, 1.38, 0]}>
                <boxGeometry args={[1.02, 0.46, 0.76]} />
                <meshStandardMaterial
                  key={texKey}
                  color={highlighted ? '#b3342b' : '#962b23'}
                  map={textures?.crimsonWood}
                  roughness={0.72}
                />
              </mesh>
              <CobaltHipRoof
                width={1.44}
                depth={1.1}
                height={0.5}
                y={1.61}
                highlighted={highlighted}
                graphics={graphics}
                useTextures={useTextures}
                roofTexture="ochre"
                roofColor="#b8843f"
                roofHighlight="#d69c4c"
                eaveColor="#e8d4a2"
              />

              {/* Tửu signboard plaque & mounting brackets above front eave */}
              <group position={[0, 0.94, 0.87]} rotation={[-0.22, 0, 0]}>
                <mesh position={[-0.26, -0.05, -0.05]}>
                  <boxGeometry args={[0.05, 0.08, 0.1]} />
                  <meshStandardMaterial color="#4a2b16" roughness={0.85} />
                </mesh>
                <mesh position={[0.26, -0.05, -0.05]}>
                  <boxGeometry args={[0.05, 0.08, 0.1]} />
                  <meshStandardMaterial color="#4a2b16" roughness={0.85} />
                </mesh>
                <mesh castShadow={lod.castShadowsOnProps} position={[0, 0, 0]}>
                  <boxGeometry args={[0.84, 0.36, 0.04]} />
                  <meshStandardMaterial color="#5c351e" roughness={0.8} />
                </mesh>
                <mesh position={[0, 0, -0.004]}>
                  <boxGeometry args={[0.88, 0.4, 0.025]} />
                  <meshStandardMaterial color="#e0b55c" roughness={0.48} metalness={0.28} />
                </mesh>
                <mesh position={[0, 0, 0.023]}>
                  <planeGeometry args={[0.8, 0.32]} />
                  <meshStandardMaterial
                    key={signTexture ? `sign-${lod.textureSize}` : 'sign-flat'}
                    color={signTexture ? '#ffffff' : '#2d1310'}
                    map={signTexture ?? undefined}
                    roughness={0.45}
                  />
                </mesh>
              </group>
            </>
          )}

          {/* Fine roof finial & hanging red porch lanterns (High only) */}
          {lod.showBuildingFineProps && (
            <>
              <mesh position={[0, 2.2, 0]}>
                <sphereGeometry args={[0.085, lod.sphereSegments, lod.sphereSegments]} />
                <meshStandardMaterial color="#eab956" metalness={0.72} roughness={0.25} />
              </mesh>
              {tier >= 2 && (
                <mesh castShadow={lod.castShadowsOnProps} position={[0, 2.34, 0]}>
                  <coneGeometry args={[0.11, 0.32, pillarSegments]} />
                  <meshStandardMaterial color="#f0c769" metalness={0.75} roughness={0.22} />
                </mesh>
              )}

              {[-0.68, 0.68].map((lx) => (
                <group key={lx} position={[lx, 0.74, 0.76]}>
                  <mesh position={[0, 0.07, 0]}>
                    <cylinderGeometry args={[0.015, 0.015, 0.14, 4]} />
                    <meshStandardMaterial color="#4a311e" roughness={0.85} />
                  </mesh>
                  <mesh castShadow={lod.castShadowsOnProps} position={[0, -0.02, 0]}>
                    <sphereGeometry args={[0.085, lod.sphereSegments, lod.sphereSegments]} />
                    <meshStandardMaterial
                      color="#df3e2c"
                      emissive="#ff7a29"
                      emissiveIntensity={0.95}
                      roughness={0.38}
                    />
                  </mesh>
                </group>
              ))}
            </>
          )}
        </group>

        {/* Fine courtyard props: waving tavern banners, wine barrels/jars, table & lantern post (High only) */}
        {lod.showBuildingFineProps && (
          <>
            <RedBanner
              position={[-1.02, 0.19, -0.18]}
              color="#c43026"
              height={1.42}
              cylinderSegments={lod.cylinderSegments}
              sphereSegments={lod.sphereSegments}
              castShadows={lod.castShadowsOnProps}
            />
            {tier >= 3 && (
              <RedBanner
                position={[1.02, 0.19, 0.62]}
                color="#e0ae49"
                height={1.25}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
            )}

            {/* Wooden wine barrels along visible west & front-right deck */}
            <group position={[-0.96, 0.19, 0.25]}>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.14, 0]}>
                <cylinderGeometry args={[0.13, 0.11, 0.28, lod.cylinderSegments]} />
                <meshStandardMaterial color="#7c4d28" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.2, 0]}>
                <cylinderGeometry args={[0.134, 0.134, 0.04, lod.cylinderSegments]} />
                <meshStandardMaterial color="#3a3632" roughness={0.65} metalness={0.4} />
              </mesh>
            </group>
            <group position={[0.92, 0.19, 0.48]}>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.12, 0]}>
                <cylinderGeometry args={[0.11, 0.095, 0.24, lod.cylinderSegments]} />
                <meshStandardMaterial color="#704422" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.17, 0]}>
                <cylinderGeometry args={[0.114, 0.114, 0.035, lod.cylinderSegments]} />
                <meshStandardMaterial color="#3a3632" roughness={0.65} metalness={0.4} />
              </mesh>
            </group>

            {/* Ceramic wine jars with crimson cloth caps */}
            {[
              [-0.96, 0.19, 0.56],
              [-0.64, 0.19, 0.68],
              [0.98, 0.19, 0.2],
            ].map(([jx, jy, jz], idx) => (
              <group key={idx} position={[jx, jy, jz]}>
                <mesh
                  castShadow={lod.castShadowsOnProps}
                  position={[0, 0.11, 0]}
                  scale={[1, 1.25, 1]}
                >
                  <sphereGeometry args={[0.1, lod.sphereSegments, lod.sphereSegments]} />
                  <meshStandardMaterial color="#8f3b26" roughness={0.45} />
                </mesh>
                <mesh position={[0, 0.23, 0]}>
                  <cylinderGeometry args={[0.05, 0.055, 0.05, pillarSegments]} />
                  <meshStandardMaterial color="#b82c24" roughness={0.75} />
                </mesh>
              </group>
            ))}

            {/* Low wooden courtyard table, stools & wine flagon */}
            <group position={[0.26, 0.19, 0.72]}>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.09, 0]}>
                <boxGeometry args={[0.32, 0.18, 0.24]} />
                <meshStandardMaterial color="#5c381b" roughness={0.86} />
              </mesh>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.2, 0]}>
                <boxGeometry args={[0.46, 0.05, 0.36]} />
                <meshStandardMaterial color="#82532a" roughness={0.82} />
              </mesh>
              <mesh position={[0.06, 0.27, -0.02]}>
                <cylinderGeometry args={[0.036, 0.048, 0.1, pillarSegments]} />
                <meshStandardMaterial color="#d4b572" roughness={0.4} />
              </mesh>
              <mesh position={[-0.08, 0.245, 0.04]}>
                <cylinderGeometry args={[0.035, 0.025, 0.04, pillarSegments]} />
                <meshStandardMaterial color="#e3d5b8" roughness={0.5} />
              </mesh>
              {[-0.31, 0.31].map((sx) => (
                <mesh key={sx} castShadow={lod.castShadowsOnProps} position={[sx, 0.08, 0]}>
                  <boxGeometry args={[0.15, 0.15, 0.15]} />
                  <meshStandardMaterial color="#6b4220" roughness={0.86} />
                </mesh>
              ))}
            </group>

            {/* Standing red courtyard entrance lantern post */}
            <group position={[0.98, 0.19, 0.82]}>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.28, 0]}>
                <cylinderGeometry args={[0.025, 0.032, 0.56, pillarSegments]} />
                <meshStandardMaterial color="#593c23" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0.6, 0]}>
                <sphereGeometry args={[0.095, lod.sphereSegments, lod.sphereSegments]} />
                <meshStandardMaterial
                  color="#df3e2c"
                  emissive="#ff7a29"
                  emissiveIntensity={0.95}
                  roughness={0.38}
                />
              </mesh>
            </group>
          </>
        )}
      </BuildingBounceGroup>

      <BuildingTag
        id={id}
        level={level}
        selected={selected}
        canUpgrade={canUpgrade}
        height={lod.showBuildingTrims ? 2.75 : 2.05}
        language={language}
      />
    </group>
  )
}

export function CentralOctagonalPavilion({
  useTextures = true,
  graphics = 'high',
}: {
  useTextures?: boolean
  graphics?: GraphicsQuality
}) {
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const plinthSegments = lod.cylinderSegments >= 12 ? 16 : lod.cylinderSegments >= 8 ? 12 : 8
  const pillarSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.67))

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      {/* Circular red-railed stone island in center of the axial lotus canal */}
      <group position={[0, 0.08, 2.3]}>
        <mesh receiveShadow castShadow position={[0, 0.18, 0]}>
          <cylinderGeometry args={[1.45, 1.55, 0.45, plinthSegments]} />
          <meshStandardMaterial
            key={texKey}
            color="#d1cabd"
            map={textures?.stoneMasonry}
            roughness={0.84}
          />
        </mesh>
        {lod.showBuildingTrims && (
          <mesh position={[0, 0.42, 0]}>
            <cylinderGeometry args={[1.38, 1.38, 0.06, plinthSegments]} />
            <meshStandardMaterial color="#a83226" roughness={0.75} />
          </mesh>
        )}
        {/* 8 Crimson pillars preserving octagonal landmark silhouette */}
        {Array.from({ length: 8 }).map((_, idx) => {
          const angle = (idx / 8) * Math.PI * 2
          return (
            <mesh
              key={idx}
              castShadow={lod.castShadowsOnProps}
              position={[Math.cos(angle) * 0.76, 0.85, Math.sin(angle) * 0.76]}
            >
              <cylinderGeometry args={[0.055, 0.06, 0.85, pillarSegments]} />
              <meshStandardMaterial color="#b33026" roughness={0.68} />
            </mesh>
          )
        })}
        {/* Tier 1 warm red/orange-gold octagonal roof */}
        <mesh castShadow position={[0, 1.42, 0]}>
          <coneGeometry args={[1.28, 0.56, 8]} />
          <meshStandardMaterial
            key={texKey}
            color="#c95628"
            map={textures?.ochreRoof}
            roughness={0.62}
          />
        </mesh>
        {/* Upper octagon */}
        {lod.showBuildingTrims && (
          <>
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 1.78, 0]}>
              <cylinderGeometry args={[0.58, 0.62, 0.44, 8]} />
              <meshStandardMaterial color="#aa2e24" roughness={0.72} />
            </mesh>
            <mesh castShadow position={[0, 2.22, 0]}>
              <coneGeometry args={[0.92, 0.56, 8]} />
              <meshStandardMaterial
                key={texKey}
                color="#d4682a"
                map={textures?.ochreRoof}
                roughness={0.58}
              />
            </mesh>
          </>
        )}
        {/* Golden spire finial */}
        {lod.showBuildingFineProps && (
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 2.66, 0]}>
            <coneGeometry args={[0.14, 0.42, Math.max(6, pillarSegments)]} />
            <meshStandardMaterial color="#efc25b" metalness={0.78} roughness={0.22} />
          </mesh>
        )}
      </group>

      {/* Axial stone arched bridges linking Gate Plaza -> Đình Bát Giác -> Forecourt */}
      {[4.65, -0.1].map((bz, bIdx) => (
        <group key={bIdx} position={[0, 0.14, bz]}>
          <mesh castShadow receiveShadow position={[0, 0.24, 0]}>
            <boxGeometry args={[1.45, 0.24, 2.15]} />
            <meshStandardMaterial
              key={texKey}
              color="#d8d2c7"
              map={textures?.stoneMasonry}
              roughness={0.85}
            />
          </mesh>
          {lod.showBuildingTrims && (
            <>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.34, 0]}>
                <boxGeometry args={[1.55, 0.1, 1.1]} />
                <meshStandardMaterial color="#e1dbd0" roughness={0.82} />
              </mesh>
              {[-0.66, 0.66].map((rx) => (
                <mesh key={rx} castShadow={lod.castShadowsOnProps} position={[rx, 0.44, 0]}>
                  <boxGeometry args={[0.1, 0.22, 2.1]} />
                  <meshStandardMaterial color="#bfb8aa" roughness={0.85} />
                </mesh>
              ))}
            </>
          )}
        </group>
      ))}
    </group>
  )
}

export function CityGateWall({
  stoneColor,
  useTextures = true,
  graphics = 'high',
}: {
  stoneColor: string
  useTextures?: boolean
  graphics?: GraphicsQuality
}) {
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const watchtowerX = [-11.4, -5.8, 5.8, 11.4]
  const merlonX = [-10.1, -8.9, -7.7, -4.1, -2.9, 2.9, 4.1, 7.7, 8.9, 10.1]
  const barricadeX = [-4.2, -2.5, 2.5, 4.2]

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      {/* Continuous SW Curtain Wall (NW & SE wings flanking centered Thành Môn at lx = 0) */}
      {[-6.5, 6.5].map((wx) => (
        <group key={wx} position={[wx, 0, 9.0]}>
          <mesh castShadow receiveShadow position={[0, 0.72, 0]}>
            <boxGeometry args={[9.8, 1.44, 0.78]} />
            <meshStandardMaterial
              key={texKey}
              color={stoneColor}
              map={textures?.stoneMasonry}
              roughness={0.88}
            />
          </mesh>
          {/* Rear parapet curb or clean low-LOD ridge */}
          <mesh position={[0, 1.48, lod.showBuildingTrims ? -0.24 : 0]}>
            <boxGeometry args={[9.75, 0.1, lod.showBuildingTrims ? 0.22 : 0.74]} />
            <meshStandardMaterial color="#d4cec1" roughness={0.86} />
          </mesh>
        </group>
      ))}

      {/* Short NW & SE corner return flank walls */}
      {[-11.4, 11.4].map((fx) => (
        <mesh key={fx} castShadow receiveShadow position={[fx, 0.64, 7.4]}>
          <boxGeometry args={[0.72, 1.28, 3.2]} />
          <meshStandardMaterial
            key={texKey}
            color={stoneColor}
            map={textures?.stoneMasonry}
            roughness={0.88}
          />
        </mesh>
      ))}

      {/* Crenellations along SW curtain wall parapet (High & Medium) */}
      {lod.showBuildingTrims &&
        merlonX.map((mx) => (
          <mesh key={mx} castShadow={lod.castShadowsOnProps} position={[mx, 1.6, 9.24]}>
            <boxGeometry args={[0.58, 0.34, 0.32]} />
            <meshStandardMaterial
              key={texKey}
              color="#cdc6b8"
              map={textures?.stoneMasonry}
              roughness={0.86}
            />
          </mesh>
        ))}

      {/* Grand Centered Thành Môn Gatehouse (lx = 0, lz = 9.0) */}
      <group position={[0, 0, 9.0]}>
        <mesh castShadow receiveShadow position={[-1.18, 0.98, 0]}>
          <boxGeometry args={[0.92, 1.96, 1.32]} />
          <meshStandardMaterial
            key={texKey}
            color={stoneColor}
            map={textures?.stoneMasonry}
            roughness={0.85}
          />
        </mesh>
        <mesh castShadow receiveShadow position={[1.18, 0.98, 0]}>
          <boxGeometry args={[0.92, 1.96, 1.32]} />
          <meshStandardMaterial
            key={texKey}
            color={stoneColor}
            map={textures?.stoneMasonry}
            roughness={0.85}
          />
        </mesh>
        <mesh castShadow receiveShadow position={[0, 1.72, 0]}>
          <boxGeometry args={[2.9, 0.56, 1.32]} />
          <meshStandardMaterial
            key={texKey}
            color={stoneColor}
            map={textures?.stoneMasonry}
            roughness={0.85}
          />
        </mesh>
        {lod.showBuildingTrims && (
          <mesh castShadow={lod.castShadowsOnProps} position={[0, 1.99, 0]}>
            <boxGeometry args={[3.08, 0.1, 1.44]} />
            <meshStandardMaterial color="#e3dccf" roughness={0.82} />
          </mesh>
        )}

        {/* Open crimson timber double gate doors welcoming approach road */}
        <mesh position={[-0.68, 0.72, -0.34]} rotation={[0, -0.52, 0]}>
          <boxGeometry args={[0.14, 1.4, 0.68]} />
          <meshStandardMaterial
            key={texKey}
            color="#7a2c21"
            map={textures?.crimsonWood}
            roughness={0.82}
          />
        </mesh>
        <mesh position={[0.68, 0.72, -0.34]} rotation={[0, 0.52, 0]}>
          <boxGeometry args={[0.14, 1.4, 0.68]} />
          <meshStandardMaterial
            key={texKey}
            color="#7a2c21"
            map={textures?.crimsonWood}
            roughness={0.82}
          />
        </mesh>

        {/* Gatehouse crimson pavilion & sweeping cobalt roof */}
        <mesh castShadow position={[0, 2.38, 0]}>
          <boxGeometry args={[2.05, 0.78, 1.08]} />
          <meshStandardMaterial
            key={texKey}
            color="#8f2922"
            map={textures?.crimsonWood}
            roughness={0.74}
          />
        </mesh>
        <CobaltHipRoof
          width={2.75}
          depth={1.6}
          height={0.62}
          y={2.77}
          highlighted={false}
          graphics={graphics}
          useTextures={useTextures}
        />

        {/* Upper Tier-2 Gatehouse Roof (High & Medium) */}
        {lod.showBuildingTrims && (
          <>
            <mesh castShadow position={[0, 3.16, 0]}>
              <boxGeometry args={[1.25, 0.42, 0.72]} />
              <meshStandardMaterial
                key={texKey}
                color="#962b23"
                map={textures?.crimsonWood}
                roughness={0.72}
              />
            </mesh>
            <CobaltHipRoof
              width={1.68}
              depth={1.06}
              height={0.48}
              y={3.37}
              highlighted={false}
              graphics={graphics}
              useTextures={useTextures}
            />
          </>
        )}

        {/* Gatehouse imperial standards & finial (High only) */}
        {lod.showBuildingFineProps && (
          <>
            <mesh position={[0, 3.96, 0]}>
              <sphereGeometry args={[0.1, lod.sphereSegments, lod.sphereSegments]} />
              <meshStandardMaterial color="#eab956" metalness={0.72} roughness={0.25} />
            </mesh>
            {[-1.22, 1.22].map((bx) => (
              <RedBanner
                key={bx}
                position={[bx, 1.98, 0.46]}
                height={1.25}
                cylinderSegments={lod.cylinderSegments}
                sphereSegments={lod.sphereSegments}
                castShadows={lod.castShadowsOnProps}
              />
            ))}
          </>
        )}
      </group>

      {/* Corner & Interval Cobalt-Blue Watchtowers */}
      {watchtowerX.map((tx) => (
        <group key={tx} position={[tx, 0, 9.0]}>
          <mesh castShadow receiveShadow position={[0, 1.04, 0]}>
            <boxGeometry args={[1.24, 2.08, 1.24]} />
            <meshStandardMaterial
              key={texKey}
              color={stoneColor}
              map={textures?.stoneMasonry}
              roughness={0.86}
            />
          </mesh>
          {lod.showBuildingTrims ? (
            <>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 2.32, 0]}>
                <boxGeometry args={[0.96, 0.48, 0.96]} />
                <meshStandardMaterial
                  key={texKey}
                  color="#8f2922"
                  map={textures?.crimsonWood}
                  roughness={0.75}
                />
              </mesh>
              <CobaltHipRoof
                width={1.36}
                depth={1.36}
                height={0.62}
                y={2.56}
                highlighted={false}
                graphics={graphics}
                useTextures={useTextures}
              />
            </>
          ) : (
            <CobaltHipRoof
              width={1.34}
              depth={1.34}
              height={0.62}
              y={2.08}
              highlighted={false}
              graphics={graphics}
              useTextures={useTextures}
            />
          )}
          {lod.showBuildingFineProps && (
            <RedBanner
              position={[0, 3.16, 0]}
              height={0.88}
              cylinderSegments={lod.cylinderSegments}
              sphereSegments={lod.sphereSegments}
              castShadows={lod.castShadowsOnProps}
            />
          )}
        </group>
      ))}

      {/* Wooden Siege Barricades flanking SW Outer Esplanade (High only) */}
      {lod.showBuildingFineProps &&
        barricadeX.map((bx) => (
          <group key={bx} position={[bx, 0.2, 11.45]}>
            <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.18, 0]}>
              <boxGeometry args={[1.15, 0.12, 0.12]} />
              <meshStandardMaterial
                key={texKey}
                color="#7c542d"
                map={textures?.timberPlank}
                roughness={0.86}
              />
            </mesh>
            {[-0.38, 0, 0.38].map((sx) => (
              <mesh
                key={sx}
                castShadow={lod.castShadowsOnProps}
                position={[sx, 0.24, 0.04]}
                rotation={[0.45, 0, 0]}
              >
                <cylinderGeometry args={[0.03, 0.05, 0.62, 5]} />
                <meshStandardMaterial color="#674322" roughness={0.88} />
              </mesh>
            ))}
          </group>
        ))}
    </group>
  )
}

export function WorkshopLandmark({
  useTextures = true,
  graphics = 'high',
}: {
  useTextures?: boolean
  graphics?: GraphicsQuality
}) {
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  return (
    <group position={WORKSHOP_LANDMARK_POS} rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      <mesh castShadow receiveShadow position={[0, 0.36, 0]}>
        <boxGeometry args={[1.65, 0.72, 1.25]} />
        <meshStandardMaterial
          key={texKey}
          color="#8d6b47"
          map={textures?.timberPlank}
          roughness={0.86}
        />
      </mesh>
      <CobaltHipRoof
        width={1.85}
        depth={1.45}
        height={0.5}
        y={0.72}
        highlighted={false}
        graphics={graphics}
        useTextures={useTextures}
        roofColor="#4f5863"
        roofHighlight="#5e6875"
      />
      {/* Twin industrial brick/stone smokestacks */}
      {[-0.45, 0.42].map((sx, idx) => (
        <mesh key={idx} castShadow={lod.castShadowsOnProps} position={[sx, 1.25, -0.35]}>
          <cylinderGeometry args={[0.14, 0.2, 1.65, lod.cylinderSegments]} />
          <meshStandardMaterial color="#7d7267" roughness={0.9} />
        </mesh>
      ))}
    </group>
  )
}
