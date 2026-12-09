import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group, Mesh } from 'three'
import { getCopy, pickLocalized } from '../game/i18n.ts'
import type { Language } from '../game/settings.ts'
import type { CombatUnitSnapshot, TroopClass } from '../game/types.ts'

export interface ActivePopup {
  text: string
  tone: 'damage' | 'crit' | 'heal' | 'status'
}

interface TroopSquad3DProps {
  unit: CombatUnitSnapshot
  position: [number, number, number]
  isActor: boolean
  isSkillCasting: boolean
  isHit: boolean
  showPlate?: boolean
  popup?: ActivePopup
  language?: Language
}

function ChibiSoldier({
  troopClass,
  pos,
  scale,
  isCommander,
  factionColor,
}: {
  troopClass: TroopClass
  pos: [number, number, number]
  scale: number
  isCommander: boolean
  factionColor: string
}) {
  if (troopClass === 'cavalry') {
    return (
      <group position={pos} scale={[scale, scale, scale]}>
        {/* Chestnut warhorse */}
        <mesh castShadow position={[0, 0.28, 0]}>
          <boxGeometry args={[0.38, 0.2, 0.16]} />
          <meshStandardMaterial color="#7d4728" roughness={0.82} />
        </mesh>
        <mesh castShadow position={[0.16, 0.39, 0]} rotation={[0, 0, -0.35]}>
          <boxGeometry args={[0.14, 0.2, 0.12]} />
          <meshStandardMaterial color="#7d4728" roughness={0.82} />
        </mesh>
        {/* Horse legs */}
        {[
          [-0.12, 0.12, -0.05],
          [-0.12, 0.12, 0.05],
          [0.12, 0.12, -0.05],
          [0.12, 0.12, 0.05],
        ].map(([lx, ly, lz], i) => (
          <mesh key={i} castShadow position={[lx, ly, lz]}>
            <boxGeometry args={[0.05, 0.22, 0.05]} />
            <meshStandardMaterial color="#5c331b" roughness={0.85} />
          </mesh>
        ))}
        {/* Saddle blanket */}
        <mesh position={[0, 0.36, 0]}>
          <boxGeometry args={[0.18, 0.08, 0.18]} />
          <meshStandardMaterial color={factionColor} roughness={0.75} />
        </mesh>
        {/* Bronze-gold armored rider */}
        <mesh castShadow position={[0, 0.52, 0]}>
          <cylinderGeometry args={[0.08, 0.1, 0.24, 8]} />
          <meshStandardMaterial color="#b98234" roughness={0.55} metalness={0.25} />
        </mesh>
        <mesh castShadow position={[0, 0.69, 0]}>
          <sphereGeometry args={[0.08, 10, 10]} />
          <meshStandardMaterial color="#ecc9a8" roughness={0.75} />
        </mesh>
        <mesh castShadow position={[0, 0.74, 0]}>
          <coneGeometry args={[0.09, 0.1, 8]} />
          <meshStandardMaterial color="#d49a3a" metalness={0.45} roughness={0.4} />
        </mesh>
        {/* Raised sabre */}
        <mesh castShadow position={[0.16, 0.72, 0.09]} rotation={[0, 0, -0.4]}>
          <boxGeometry args={[0.035, 0.34, 0.025]} />
          <meshStandardMaterial color="#dce4eb" metalness={0.7} roughness={0.28} />
        </mesh>
      </group>
    )
  }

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
      <mesh castShadow position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.095, 0.125, 0.34, 8]} />
        <meshStandardMaterial color={bodyColor} roughness={0.72} />
      </mesh>
      {/* Sash / armor trim */}
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.11, 0.115, 0.1, 8]} />
        <meshStandardMaterial color={trimColor} roughness={0.7} />
      </mesh>
      {/* Head */}
      <mesh castShadow position={[0, 0.47, 0]}>
        <sphereGeometry args={[0.088, 10, 10]} />
        <meshStandardMaterial color="#ecc9a8" roughness={0.75} />
      </mesh>
      {/* Helmet / Hat */}
      {troopClass === 'strategist' ? (
        <mesh castShadow position={[0, 0.55, 0]}>
          <boxGeometry args={[0.18, 0.08, 0.14]} />
          <meshStandardMaterial color="#232a32" roughness={0.75} />
        </mesh>
      ) : (
        <mesh castShadow position={[0, 0.53, 0]}>
          <coneGeometry args={[0.1, 0.11, 8]} />
          <meshStandardMaterial
            color={troopClass === 'archer' ? '#2f633a' : '#737f8c'}
            metalness={troopClass === 'archer' ? 0.1 : 0.4}
            roughness={0.5}
          />
        </mesh>
      )}
      {isCommander && troopClass !== 'strategist' && (
        <mesh position={[-0.04, 0.62, 0]} rotation={[0, 0, 0.4]}>
          <boxGeometry args={[0.03, 0.12, 0.03]} />
          <meshStandardMaterial color={factionColor} roughness={0.7} />
        </mesh>
      )}

      {/* Class-specific weapon silhouette */}
      {troopClass === 'infantry' && (
        <>
          <mesh castShadow position={[0.14, 0.34, 0.06]} rotation={[0, 0, -0.45]}>
            <boxGeometry args={[0.04, 0.28, 0.03]} />
            <meshStandardMaterial color="#d8e0e8" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh castShadow position={[0.08, 0.24, -0.11]} rotation={[0, Math.PI / 2, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 0.04, 12]} />
            <meshStandardMaterial color="#a63127" roughness={0.68} />
          </mesh>
        </>
      )}

      {troopClass === 'spearman' && (
        <group position={[0.12, 0.38, 0.06]} rotation={[0, 0, -0.55]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.016, 0.016, 0.58, 6]} />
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
          <mesh castShadow position={[0.12, 0.28, 0.04]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.13, 0.016, 6, 12, Math.PI]} />
            <meshStandardMaterial color="#7d4f28" roughness={0.8} />
          </mesh>
          <mesh position={[-0.1, 0.3, 0]}>
            <cylinderGeometry args={[0.03, 0.03, 0.18, 6]} />
            <meshStandardMaterial color="#694322" roughness={0.85} />
          </mesh>
        </>
      )}

      {troopClass === 'strategist' && (
        <mesh castShadow position={[0.13, 0.32, 0.08]} rotation={[0.2, 0, -0.4]}>
          <coneGeometry args={[0.1, 0.14, 5]} />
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
  isSkillCasting,
  isHit,
  showPlate = true,
  popup,
  language = 'vi',
}: TroopSquad3DProps) {
  const copy = getCopy(language)
  const squadRef = useRef<Group>(null)
  const auraRef = useRef<Mesh>(null)
  const flagRef = useRef<Mesh>(null)
  const isAlive = unit.troops > 0
  const facingDir = unit.side === 'player' ? 1 : -1
  const factionColor = unit.side === 'player' ? '#b82b24' : '#2a68b3'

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
  const flankerCount = isAlive ? Math.max(0, Math.ceil(troopRatio * 4)) : 0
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
          <ringGeometry args={[0.62, 0.72, 28]} />
          <meshBasicMaterial color="#f0c45d" />
        </mesh>
      )}

      {/* Skill aura pillar & magic charge ring */}
      {isSkillCasting && isAlive && (
        <group>
          <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.5, 0.85, 32]} />
            <meshBasicMaterial color={skillAuraColor} transparent opacity={0.78} />
          </mesh>
          <mesh ref={auraRef} position={[0, 1.05, 0]}>
            <cylinderGeometry args={[0.56, 0.76, 2.05, 16, 1, true]} />
            <meshBasicMaterial color={skillAuraColor} transparent opacity={0.44} />
          </mesh>
        </group>
      )}

      {/* Animated Squad Miniature Group */}
      {isAlive && (
        <group ref={squadRef} rotation={[0, unit.side === 'player' ? 0 : Math.PI, 0]}>
          {/* Faction Pennant Flag */}
          <group position={[-0.45, 0.08, -0.45]}>
            <mesh castShadow position={[0, 0.55, 0]}>
              <cylinderGeometry args={[0.02, 0.024, 1.1, 6]} />
              <meshStandardMaterial color="#593c23" roughness={0.85} />
            </mesh>
            <mesh ref={flagRef} castShadow position={[0.14, 0.92, 0]}>
              <boxGeometry args={[0.26, 0.22, 0.02]} />
              <meshStandardMaterial color={factionColor} roughness={0.75} />
            </mesh>
          </group>

          {/* Lead Commander */}
          <ChibiSoldier
            troopClass={unit.troopClass}
            pos={[0.08, 0.08, 0]}
            scale={unit.isBoss ? 1.38 : 1.14}
            isCommander
            factionColor={factionColor}
          />

          {/* Flanker Soldiers */}
          {flankerOffsets.slice(0, flankerCount).map((offset, idx) => (
            <ChibiSoldier
              key={idx}
              troopClass={unit.troopClass}
              pos={[offset[0], 0.08, offset[2]]}
              scale={0.86}
              isCommander={false}
              factionColor={factionColor}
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
