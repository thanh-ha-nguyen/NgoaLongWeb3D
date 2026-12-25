import type { GraphicsQuality } from '../game/settings.ts'
import {
  BuildingBounceGroup,
  BuildingTag,
  CobaltHipRoof,
  RedBanner,
  SelectionRing,
} from './CitadelBuildingParts.tsx'
import type { InteractiveBuildingProps } from './CitadelBuildingParts.tsx'
import ArmoryBuilding from './buildings/armory.tsx'
import BarracksBuilding from './buildings/barracks.tsx'
import MainHallBuilding from './buildings/main-hall.tsx'
import MarketBuilding from './buildings/market.tsx'
import StrategyHallBuilding from './buildings/strategy-hall.tsx'
import TavernBuilding from './buildings/tavern.tsx'
import TrainingGroundBuilding from './buildings/training-ground.tsx'
import { CITADEL_AXIS_ROTATION_Y } from './citadelLayout.ts'
import { resolveBuildingTextures } from './textures.ts'

export {
  ArmoryBuilding,
  BarracksBuilding,
  BuildingBounceGroup,
  BuildingTag,
  CobaltHipRoof,
  MainHallBuilding,
  MarketBuilding,
  RedBanner,
  SelectionRing,
  StrategyHallBuilding,
  TavernBuilding,
  TrainingGroundBuilding,
}
export type { InteractiveBuildingProps }

export function CentralOctagonalPavilion({
  useTextures = true,
  graphics = 'high',
}: {
  useTextures?: boolean
  graphics?: GraphicsQuality
}) {
  const { lod, textures, texKey } = resolveBuildingTextures(graphics, useTextures)
  const plinthSegments = lod.cylinderSegments >= 12 ? 16 : lod.cylinderSegments >= 8 ? 12 : 8

  return (
    <group rotation={[0, CITADEL_AXIS_ROTATION_Y, 0]}>
      {/* Empty circular stone dais in center of axial lotus canal (hosts Tháp Thí Luyện #66) */}
      <group position={[0, 0.08, 1.7]}>
        <mesh receiveShadow castShadow position={[0, 0.24, 0]}>
          <cylinderGeometry args={[1.75, 1.9, 0.48, plinthSegments]} />
          <meshStandardMaterial
            key={texKey}
            color="#d8d2c7"
            map={textures?.stoneMasonry}
            roughness={0.84}
          />
        </mesh>
        {lod.showBuildingTrims && (
          <mesh position={[0, 0.49, 0]}>
            <cylinderGeometry args={[1.62, 1.62, 0.05, plinthSegments]} />
            <meshStandardMaterial color="#e5dfd4" roughness={0.82} />
          </mesh>
        )}
      </group>

      {/* Stepped Cruciform White-Stone Bridge (4 cardinal arms linking the empty dais) */}
      {[
        { pos: [0, 0.14, 4.0] as const, rotY: 0, len: 2.15 },
        { pos: [0, 0.14, -0.35] as const, rotY: 0, len: 1.5 },
        { pos: [-1.9, 0.14, 1.7] as const, rotY: Math.PI / 2, len: 1.65 },
        { pos: [1.9, 0.14, 1.7] as const, rotY: Math.PI / 2, len: 1.65 },
      ].map((arm, bIdx) => (
        <group
          key={bIdx}
          position={[arm.pos[0], arm.pos[1], arm.pos[2]]}
          rotation={[0, arm.rotY, 0]}
        >
          <mesh castShadow receiveShadow position={[0, 0.22, 0]}>
            <boxGeometry args={[1.38, 0.22, arm.len]} />
            <meshStandardMaterial
              key={texKey}
              color="#d8d2c7"
              map={textures?.stoneMasonry}
              roughness={0.85}
            />
          </mesh>
          {/* Stepped central crest & stone balustrades */}
          {lod.showBuildingTrims && (
            <>
              <mesh castShadow={lod.castShadowsOnProps} position={[0, 0.33, 0]}>
                <boxGeometry args={[1.46, 0.1, arm.len * 0.54]} />
                <meshStandardMaterial color="#e5dfd4" roughness={0.82} />
              </mesh>
              {[-0.63, 0.63].map((rx) => (
                <mesh key={rx} castShadow={lod.castShadowsOnProps} position={[rx, 0.42, 0]}>
                  <boxGeometry args={[0.1, 0.22, arm.len - 0.06]} />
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
