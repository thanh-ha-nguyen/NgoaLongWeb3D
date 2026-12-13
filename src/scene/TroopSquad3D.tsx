import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group, Mesh } from 'three'
import { getCopy, pickLocalized } from '../game/i18n.ts'
import type { GraphicsQuality, Language } from '../game/settings.ts'
import type { CombatUnitSnapshot, TroopClass } from '../game/types.ts'
import { isLoopingAnimationCategory, resolveUnitCharacterModel } from './characterModels.ts'
import type { CharacterAnimationClip } from './characterModels.ts'
import { computeLodFlankerCount, getLodProfile } from './lod.ts'
import type { LodProfile } from './lod.ts'
import { ShadowReaperModel } from './ShadowReaperModel.tsx'

export interface ActivePopup {
  text: string
  tone: 'damage' | 'crit' | 'heal' | 'status'
}

export interface TroopSquad3DProps {
  unit: CombatUnitSnapshot
  position: [number, number, number]
  isActor: boolean
  isAttacking?: boolean
  isSkillCasting: boolean
  isHit: boolean
  actionKey?: string
  showPlate?: boolean
  popup?: ActivePopup
  graphics?: GraphicsQuality
  language?: Language
}

function ChibiSoldier({
  troopClass,
  pos,
  scale,
  isCommander,
  factionColor,
  lod,
}: {
  troopClass: TroopClass
  pos: [number, number, number]
  scale: number
  isCommander: boolean
  factionColor: string
  lod: LodProfile
}) {
  const primaryShadow = isCommander || lod.castShadowsOnProps
  const detailShadow = lod.castShadowsOnProps

  if (troopClass === 'cavalry') {
    return (
      <group position={pos} scale={[scale, scale, scale]}>
        {/* Chestnut warhorse */}
        <mesh castShadow={primaryShadow} position={[0, 0.28, 0]}>
          <boxGeometry args={[0.38, 0.2, 0.16]} />
          <meshStandardMaterial color="#7d4728" roughness={0.82} />
        </mesh>
        <mesh castShadow={primaryShadow} position={[0.16, 0.39, 0]} rotation={[0, 0, -0.35]}>
          <boxGeometry args={[0.14, 0.2, 0.12]} />
          <meshStandardMaterial color="#7d4728" roughness={0.82} />
        </mesh>
        {/* Horse legs (4 individual legs on High/Medium, 2 consolidated blocks on Low) */}
        {lod.showSoldierAccents
          ? [
              [-0.12, 0.12, -0.05],
              [-0.12, 0.12, 0.05],
              [0.12, 0.12, -0.05],
              [0.12, 0.12, 0.05],
            ].map(([lx, ly, lz], i) => (
              <mesh key={i} castShadow={detailShadow} position={[lx, ly, lz]}>
                <boxGeometry args={[0.05, 0.22, 0.05]} />
                <meshStandardMaterial color="#5c331b" roughness={0.85} />
              </mesh>
            ))
          : [
              [-0.12, 0.12, 0],
              [0.12, 0.12, 0],
            ].map(([lx, ly, lz], i) => (
              <mesh key={i} position={[lx, ly, lz]}>
                <boxGeometry args={[0.055, 0.22, 0.14]} />
                <meshStandardMaterial color="#5c331b" roughness={0.85} />
              </mesh>
            ))}
        {/* Saddle blanket */}
        {lod.showSoldierAccents && (
          <mesh position={[0, 0.36, 0]}>
            <boxGeometry args={[0.18, 0.08, 0.18]} />
            <meshStandardMaterial color={factionColor} roughness={0.75} />
          </mesh>
        )}
        {/* Bronze-gold armored rider */}
        <mesh castShadow={primaryShadow} position={[0, 0.52, 0]}>
          <cylinderGeometry args={[0.08, 0.1, 0.24, lod.cylinderSegments]} />
          <meshStandardMaterial color="#b98234" roughness={0.55} metalness={0.25} />
        </mesh>
        <mesh castShadow={primaryShadow} position={[0, 0.69, 0]}>
          <sphereGeometry args={[0.08, lod.sphereSegments, lod.sphereSegments]} />
          <meshStandardMaterial color="#ecc9a8" roughness={0.75} />
        </mesh>
        <mesh castShadow={detailShadow} position={[0, 0.74, 0]}>
          <coneGeometry args={[0.09, 0.1, lod.cylinderSegments]} />
          <meshStandardMaterial color="#d49a3a" metalness={0.45} roughness={0.4} />
        </mesh>
        {/* Raised sabre */}
        <mesh castShadow={detailShadow} position={[0.16, 0.72, 0.09]} rotation={[0, 0, -0.4]}>
          <boxGeometry args={[0.035, 0.34, 0.025]} />
          <meshStandardMaterial color="#dce4eb" metalness={0.7} roughness={0.28} />
        </mesh>
      </group>
    )
  }

  const thinSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))
  const bowTubularSegments = Math.max(4, Math.floor(lod.sphereSegments * 0.5))

  const bodyColor =
    troopClass === 'infantry'
      ? '#5c6673'
      : troopClass === 'spearman'
        ? '#396b99'
        : troopClass === 'archer'
          ? '#357343'
          : '#ebe6da'

  const trimColor =
    troopClass === 'strategist' ? '#2c5b6e' : troopClass === 'archer' ? '#244d2d' : factionColor

  return (
    <group position={pos} scale={[scale, scale, scale]}>
      {/* Torso */}
      <mesh castShadow={primaryShadow} position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.095, 0.125, 0.34, lod.cylinderSegments]} />
        <meshStandardMaterial color={bodyColor} roughness={0.72} />
      </mesh>
      {/* Sash / armor trim */}
      {lod.showSoldierAccents && (
        <mesh position={[0, 0.24, 0]}>
          <cylinderGeometry args={[0.11, 0.115, 0.1, lod.cylinderSegments]} />
          <meshStandardMaterial color={trimColor} roughness={0.7} />
        </mesh>
      )}
      {/* Head */}
      <mesh castShadow={primaryShadow} position={[0, 0.47, 0]}>
        <sphereGeometry args={[0.088, lod.sphereSegments, lod.sphereSegments]} />
        <meshStandardMaterial color="#ecc9a8" roughness={0.75} />
      </mesh>
      {/* Helmet / Hat */}
      {troopClass === 'strategist' ? (
        <mesh castShadow={detailShadow} position={[0, 0.55, 0]}>
          <boxGeometry args={[0.18, 0.08, 0.14]} />
          <meshStandardMaterial color="#232a32" roughness={0.75} />
        </mesh>
      ) : (
        <mesh castShadow={detailShadow} position={[0, 0.53, 0]}>
          <coneGeometry args={[0.1, 0.11, lod.cylinderSegments]} />
          <meshStandardMaterial
            color={troopClass === 'archer' ? '#2f633a' : '#737f8c'}
            metalness={troopClass === 'archer' ? 0.1 : 0.4}
            roughness={0.5}
          />
        </mesh>
      )}
      {isCommander && troopClass !== 'strategist' && lod.showSoldierAccents && (
        <mesh position={[-0.04, 0.62, 0]} rotation={[0, 0, 0.4]}>
          <boxGeometry args={[0.03, 0.12, 0.03]} />
          <meshStandardMaterial color={factionColor} roughness={0.7} />
        </mesh>
      )}

      {/* Class-specific weapon silhouette */}
      {troopClass === 'infantry' && (
        <>
          <mesh castShadow={detailShadow} position={[0.14, 0.34, 0.06]} rotation={[0, 0, -0.45]}>
            <boxGeometry args={[0.04, 0.28, 0.03]} />
            <meshStandardMaterial color="#d8e0e8" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh
            castShadow={detailShadow}
            position={[0.08, 0.24, -0.11]}
            rotation={[0, Math.PI / 2, 0]}
          >
            <cylinderGeometry args={[0.11, 0.11, 0.04, lod.cylinderSegments]} />
            <meshStandardMaterial color="#a63127" roughness={0.68} />
          </mesh>
        </>
      )}

      {troopClass === 'spearman' && (
        <group position={[0.12, 0.38, 0.06]} rotation={[0, 0, -0.55]}>
          <mesh castShadow={detailShadow}>
            <cylinderGeometry args={[0.016, 0.016, 0.58, thinSegments]} />
            <meshStandardMaterial color="#6e4a29" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.32, 0]}>
            <coneGeometry args={[0.035, 0.12, 4]} />
            <meshStandardMaterial color="#e0e8f0" metalness={0.72} roughness={0.25} />
          </mesh>
        </group>
      )}

      {troopClass === 'archer' && (
        <>
          <mesh
            castShadow={detailShadow}
            position={[0.12, 0.28, 0.04]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <torusGeometry
              args={[0.13, 0.016, bowTubularSegments, lod.cylinderSegments, Math.PI]}
            />
            <meshStandardMaterial color="#7d4f28" roughness={0.8} />
          </mesh>
          {lod.showSoldierAccents && (
            <mesh position={[-0.1, 0.3, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.18, thinSegments]} />
              <meshStandardMaterial color="#694322" roughness={0.85} />
            </mesh>
          )}
        </>
      )}

      {troopClass === 'strategist' && (
        <mesh castShadow={detailShadow} position={[0.13, 0.32, 0.08]} rotation={[0.2, 0, -0.4]}>
          <coneGeometry args={[0.1, 0.14, thinSegments]} />
          <meshStandardMaterial color="#f5f7fa" roughness={0.5} />
        </mesh>
      )}
    </group>
  )
}

export function TroopSquad3D({
  unit,
  position,
  isActor,
  isAttacking = false,
  isSkillCasting,
  isHit,
  actionKey = 'idle',
  showPlate = true,
  popup,
  graphics = 'high',
  language = 'vi',
}: TroopSquad3DProps) {
  const copy = getCopy(language)
  const lod = getLodProfile(graphics)
  const characterModelId = resolveUnitCharacterModel(unit)
  const isAlive = unit.troops > 0
  const commanderClip: CharacterAnimationClip = !isAlive
    ? 'Death'
    : isSkillCasting
      ? 'Skill'
      : isHit
        ? 'Hit'
        : isAttacking
          ? 'Attack'
          : isActor
            ? 'Move'
            : 'Idle'
  const squadRef = useRef<Group>(null)
  const auraRef = useRef<Mesh>(null)
  const flagRef = useRef<Mesh>(null)
  const facingDir = unit.side === 'player' ? 1 : -1
  const factionColor = unit.side === 'player' ? '#b82b24' : '#2a68b3'
  const poleSegments = Math.max(4, Math.floor(lod.cylinderSegments * 0.55))

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (flagRef.current) {
      flagRef.current.rotation.y = Math.sin(t * 3.1 + unit.slot * 0.9) * 0.24
    }
    if (squadRef.current) {
      const targetX = isSkillCasting ? facingDir * 0.25 : isActor ? facingDir * 0.55 : 0
      squadRef.current.position.x += (targetX - squadRef.current.position.x) * 0.2
      const targetY = isSkillCasting
        ? 0.14 + Math.sin(t * 7) * 0.04
        : Math.sin(t * 2.4 + unit.slot) * 0.02
      squadRef.current.position.y += (targetY - squadRef.current.position.y) * 0.18
      const targetScale = isSkillCasting ? 1.12 : 1.0
      const nextScale = squadRef.current.scale.x + (targetScale - squadRef.current.scale.x) * 0.16
      squadRef.current.scale.setScalar(nextScale)

      if (isHit) {
        squadRef.current.position.z = Math.sin(t * 42) * 0.09
      } else {
        squadRef.current.position.z += (0 - squadRef.current.position.z) * 0.2
      }
    }
    if (auraRef.current && isSkillCasting) {
      const s = 1 + Math.sin(t * 9) * 0.14
      auraRef.current.scale.set(s, 1.1, s)
    }
  })

  const troopRatio = Math.max(0, unit.troops / Math.max(1, unit.maxTroops))
  const flankerCount = computeLodFlankerCount(troopRatio, isAlive, graphics)
  const flankerOffsets: Array<[number, number, number]> = [
    [-0.36, 0, -0.34],
    [-0.36, 0, 0.34],
    [0.24, 0, -0.36],
    [0.24, 0, 0.36],
  ]

  const moralePct = Math.min(100, Math.round((unit.morale / 100) * 100))
  const skillAuraColor =
    unit.skill.target === 'all-allies'
      ? '#4bd49c'
      : unit.skill.channel === 'strategy'
        ? '#58d8e6'
        : unit.skill.channel === 'tactic'
          ? '#e8523f'
          : '#f0b849'

  return (
    <group position={position}>
      {/* Ground grid slot pad */}
      <mesh receiveShadow position={[0, 0.04, 0]}>
        <boxGeometry args={[1.45, 0.08, 1.45]} />
        <meshStandardMaterial
          color={
            !isAlive
              ? '#2e332e'
              : isHit
                ? '#782d2a'
                : isActor
                  ? '#5c5a37'
                  : unit.side === 'player'
                    ? '#434d39'
                    : '#37444f'
          }
          roughness={0.9}
        />
      </mesh>

      {/* Active turn golden ring */}
      {isActor && isAlive && (
        <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.62, 0.72, lod.ringSegments]} />
          <meshBasicMaterial color="#f0c45d" />
        </mesh>
      )}

      {/* Skill aura pillar & magic charge ring */}
      {isSkillCasting && isAlive && (
        <group>
          <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.5, 0.85, lod.ringSegments]} />
            <meshBasicMaterial color={skillAuraColor} transparent opacity={0.78} />
          </mesh>
          <mesh ref={auraRef} position={[0, 1.05, 0]}>
            <cylinderGeometry args={[0.56, 0.76, 2.05, lod.cylinderSegments, 1, true]} />
            <meshBasicMaterial color={skillAuraColor} transparent opacity={0.44} />
          </mesh>
        </group>
      )}

      {/* Animated Squad Miniature Group */}
      {isAlive && (
        <group ref={squadRef} rotation={[0, unit.side === 'player' ? 0 : Math.PI, 0]}>
          {/* Faction Pennant Flag (High LOD) */}
          {lod.showBuildingFineProps && (
            <group position={[-0.45, 0.08, -0.45]}>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.55, 0]}>
                <cylinderGeometry args={[0.02, 0.024, 1.1, poleSegments]} />
                <meshStandardMaterial color="#593c23" roughness={0.85} />
              </mesh>
              <mesh ref={flagRef} castShadow={lod.castShadowsOnProps} position={[0.14, 0.92, 0]}>
                <boxGeometry args={[0.26, 0.22, 0.02]} />
                <meshStandardMaterial color={factionColor} roughness={0.75} />
              </mesh>
            </group>
          )}

          {/* Lead Commander */}
          {characterModelId === 'shadow-reaper' ? (
            <ShadowReaperModel
              clip={commanderClip}
              loop={isLoopingAnimationCategory(commanderClip)}
              playSeq={actionKey}
              graphics={graphics}
              position={[0.08, 0.08, 0]}
              rotation={[0, Math.PI / 2, 0]}
              scale={unit.isBoss ? 1.18 : 0.98}
            />
          ) : (
            <ChibiSoldier
              troopClass={unit.troopClass}
              pos={[0.08, 0.08, 0]}
              scale={unit.isBoss ? 1.38 : 1.14}
              isCommander
              factionColor={factionColor}
              lod={lod}
            />
          )}

          {/* Flanker Soldiers */}
          {flankerOffsets.slice(0, flankerCount).map((offset, idx) => (
            <ChibiSoldier
              key={idx}
              troopClass={unit.troopClass}
              pos={[offset[0], 0.08, offset[2]]}
              scale={0.86}
              isCommander={false}
              factionColor={factionColor}
              lod={lod}
            />
          ))}
        </group>
      )}

      {/* Floating Battle Unit Plate */}
      {showPlate && (
        <Html
          position={[0, unit.isBoss ? 1.55 : 1.28, 0]}
          center
          distanceFactor={14}
          zIndexRange={[8, 0]}
        >
          <div
            className={`unit-plate ${unit.side === 'player' ? 'is-player' : 'is-enemy'}${!isAlive ? ' is-dead' : ''}`}
          >
            {popup && <div className={`battle-popup is-${popup.tone}`}>{popup.text}</div>}
            <div className="unit-plate-name">
              {pickLocalized(language, unit.nameVi, unit.nameEn)}
              {unit.isBoss ? ' ★' : ''}
            </div>
            <div className="unit-plate-bars">
              <div className="unit-bar-track">
                <div
                  className="unit-bar-fill is-hp"
                  style={{ width: `${Math.round(troopRatio * 100)}%` }}
                />
              </div>
              <div className="unit-bar-track">
                <div
                  className={`unit-bar-fill is-morale${unit.morale >= 100 ? ' is-ready' : ''}`}
                  style={{ width: `${moralePct}%` }}
                />
              </div>
            </div>
            <div className="unit-plate-meta">
              <span>{unit.troops}</span>
              <span>
                {copy.battle.moraleShort} {unit.morale}
              </span>
            </div>
            {(unit.stunTurns > 0 || unit.defDownTurns > 0 || unit.atkUpTurns > 0) && isAlive && (
              <div className="unit-status-row">
                {unit.stunTurns > 0 && (
                  <span className="status-tag is-stun">{copy.battle.stunnedTag}</span>
                )}
                {unit.defDownTurns > 0 && (
                  <span className="status-tag is-debuff">{copy.battle.defDownTag}</span>
                )}
                {unit.atkUpTurns > 0 && (
                  <span className="status-tag is-buff">{copy.battle.atkUpTag}</span>
                )}
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  )
}
