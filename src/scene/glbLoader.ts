import {
  AdditiveBlending,
  AnimationMixer,
  Color,
  DoubleSide,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PMREMGenerator,
  PlaneGeometry,
  Quaternion,
  Scene,
  Vector3,
} from 'three'
import type { Texture, WebGLRenderer } from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkeletonScene } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { GraphicsQuality } from '../game/settings.ts'
import type { Season } from '../game/types.ts'
import {
  getBuildingGlbCastShadow,
  getBuildingSeasonTint,
  normalizeBuildingManifest,
  normalizeEnvironmentManifest,
  shouldShowBuildingPart,
} from './buildingModels.ts'
import type { NormalizedBuildingModelMeta, NormalizedEnvironmentKitMeta } from './buildingModels.ts'
import {
  classifyExclusiveLodNode,
  shouldCastShadowForGlbNode,
  shouldShowExclusiveLodNode,
  shouldShowGlbNodeForLod,
} from './characterModels.ts'
import { citadelGlbLoadQueue } from './glbLoadQueue.ts'
import { getLodProfile } from './lod.ts'

export { citadelGlbLoadQueue }

export function setShadowMapAutoUpdate(gl: WebGLRenderer, autoUpdate: boolean): void {
  gl.shadowMap.autoUpdate = autoUpdate
  gl.shadowMap.needsUpdate = true
}

export function requestShadowMapUpdate(gl: WebGLRenderer): void {
  gl.shadowMap.needsUpdate = true
}

const gltfPromiseCache = new Map<string, Promise<GLTF>>()
const gltfRefCounts = new Map<string, number>()
const gltfEvictTimers = new Map<string, ReturnType<typeof setTimeout>>()
const sharedLoader = new GLTFLoader()
sharedLoader.setMeshoptDecoder(MeshoptDecoder)
let buildingManifestPromise: Promise<NormalizedBuildingModelMeta[]> | null = null
let environmentManifestPromise: Promise<NormalizedEnvironmentKitMeta[]> | null = null

const ADDITIVE_VFX_MATERIAL_NAMES = new Set([
  'Mat_AuraRay',
  'Mat_AuraHalo',
  'Mat_SlashWhite',
  'Mat_SlashPink',
  'Mat_SlashViolet',
  'Mat_CyanEyeGlow',
  'Mat_VfxMagentaCyan',
  'Mat_VfxCyanCore',
])

const HELLFIRE_ANIMATED_MATERIALS = new Set(['Mat_AuraRay', 'Mat_AuraHalo'])

interface HellfireUniforms {
  uHellfireTime: { value: number }
  uFlameDrag: { value: Vector3 }
}

interface HellfirePhysicsState {
  flameBone: Object3D | null
  prevWorldPos: Vector3
  hasPrevPos: boolean
  smoothDragWorld: Vector3
}

const WORLD_UP = new Vector3(0, 1, 0)
const _tmpParentQuat = new Quaternion()
const _tmpTargetWorldQuat = new Quaternion()
const _tmpInvTargetQuat = new Quaternion()
const _tmpForward = new Vector3()
const _tmpWorldPos = new Vector3()
const _tmpVel = new Vector3()
const _tmpTargetDrag = new Vector3()
const _tmpLocalDrag = new Vector3()

const HELLFIRE_FRAG_NOISE_GLSL = `
uniform float uHellfireTime;
varying vec2 vHellfireUv;
varying vec3 vFlameLocalPos;
varying vec3 vFlameViewNormal;

float hellfireHash3(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float hellfireNoise3(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(
      mix(hellfireHash3(i + vec3(0, 0, 0)), hellfireHash3(i + vec3(1, 0, 0)), f.x),
      mix(hellfireHash3(i + vec3(0, 1, 0)), hellfireHash3(i + vec3(1, 1, 0)), f.x),
      f.y
    ),
    mix(
      mix(hellfireHash3(i + vec3(0, 0, 1)), hellfireHash3(i + vec3(1, 0, 1)), f.x),
      mix(hellfireHash3(i + vec3(0, 1, 1)), hellfireHash3(i + vec3(1, 1, 1)), f.x),
      f.y
    ),
    f.z
  );
}

float hellfireFbm3(vec3 p) {
  float v = 0.0;
  float a = 0.54;
  for (int i = 0; i < 3; i++) {
    v += a * hellfireNoise3(p);
    p = p * 2.08 + vec3(13.1, 7.7, 5.3);
    a *= 0.48;
  }
  return v;
}
`

function installHellfireShader(mat: MeshStandardMaterial): void {
  const uniforms: HellfireUniforms = {
    uHellfireTime: { value: 0 },
    uFlameDrag: { value: new Vector3(0, 0, 0) },
  }
  mat.userData._hellfireUniforms = uniforms
  mat.customProgramCacheKey = () => 'hellfire-volumetric-v2'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHellfireTime = uniforms.uHellfireTime
    shader.uniforms.uFlameDrag = uniforms.uFlameDrag

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uHellfireTime;
uniform vec3 uFlameDrag;
varying vec2 vHellfireUv;
varying vec3 vFlameLocalPos;
varying vec3 vFlameViewNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
// Derive normalized height strictly from local Y (-0.156 skull base -> +0.764 apex)
// so it is immune to glTF UV V-flip!
float hMask = clamp((position.y + 0.156) / 0.92, 0.0, 1.0);
vHellfireUv = vec2(uv.x, hMask);
float bend = hMask * hMask;
float t = uHellfireTime;
// Energetic rising flame turbulence + organic lateral lick displacement
float waveX = sin(position.y * 12.2 - t * 13.0 + position.z * 9.6) * 0.60
            + cos(position.y * 20.5 - t * 19.5 - position.x * 12.8) * 0.40;
float waveZ = cos(position.y * 12.8 - t * 14.2 + position.x * 10.2) * 0.60
            + sin(position.y * 21.8 - t * 21.0 + position.z * 11.5) * 0.40;
float surge = sin(t * 15.0 + position.x * 9.0 - position.z * 7.7) * 0.55
            + cos(t * 24.0 + position.y * 6.4) * 0.45;
transformed.x += waveX * 0.086 * bend + uFlameDrag.x * bend * 1.10;
transformed.z += waveZ * 0.086 * bend + uFlameDrag.z * bend * 1.10;
transformed.y += (0.056 * surge + 0.022 * sin(t * 11.0)) * hMask + clamp(uFlameDrag.y, -0.16, 0.22) * bend * 0.45;
vFlameLocalPos = transformed;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
vFlameViewNormal = normalize(normalMatrix * objectNormal);`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HELLFIRE_FRAG_NOISE_GLSL}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float t = uHellfireTime;
float h = clamp(vHellfireUv.y, 0.0, 1.0);

// Vertically stretched 3D fire turbulence scrolling rapidly upward (+Y)
vec3 sampleP = vFlameLocalPos * vec3(9.4, 3.45, 9.4);
vec3 curl = vec3(
  sin(sampleP.y * 2.1 - t * 7.5 + sampleP.z * 1.1),
  0.25 * cos(sampleP.x * 1.8 - t * 6.0),
  cos(sampleP.y * 1.9 - t * 7.0 - sampleP.x * 1.1)
) * (0.34 + 0.72 * h);

float f1 = hellfireFbm3(sampleP + curl + vec3(0.0, -t * 5.2, 0.0));
float f2 = hellfireFbm3(sampleP * 2.15 - curl * 0.65 + vec3(3.1, -t * 8.8, -2.3));
float fireField = f1 * 0.62 + f2 * 0.38;

// Keep blazing fire hugging the skull sides/temples while softly feathering upper silhouette edges
float ndv = abs(dot(normalize(vFlameViewNormal), normalize(vViewPosition)));
float edgeSoft = mix(smoothstep(0.03, 0.32, ndv), smoothstep(0.08, 0.52, ndv), h);

// Clear the front face oval (eyes, nose, teeth) while brow, temples, cheeks & crown burn fiercely
float faceHoriz = 1.0 - smoothstep(0.082, 0.158, abs(vFlameLocalPos.x));
float faceFront = smoothstep(0.03, 0.145, vFlameLocalPos.z);
float faceVert = 1.0 - smoothstep(0.068, 0.165, vFlameLocalPos.y);
float faceClearance = 1.0 - 0.94 * faceHoriz * faceFront * faceVert;

// Base hugs skull smoothly (h=0..0.15), upper flame breaks into wild dancing tongues (h=0.35..1.0)
float baseFade = smoothstep(0.0, 0.12, h);
float flameEnergy = fireField + (1.0 - pow(h, 0.68)) * 0.44;
float tongues = smoothstep(0.46 + h * 0.34, 0.68 + h * 0.30, flameEnergy);
float topBreak = 1.0 - smoothstep(0.62, 0.98, h + (0.54 - fireField) * 0.52);

// Radial temperature: hot cyan-white inner core against skull -> saturated electric blue outer tongues
float radDist = length(vFlameLocalPos.xz);
float innerCore = 1.0 - smoothstep(0.13, 0.265, radDist);
float heat = clamp(
  (flameEnergy - 0.42) * 1.28 + innerCore * 0.38 * (1.0 - h * 0.72) - h * 0.42,
  0.0,
  1.0
);

float flicker = 0.88 + 0.16 * sin(t * 19.0 + vFlameLocalPos.x * 13.0) + 0.10 * cos(t * 31.0 - vFlameLocalPos.z * 11.0);
float density = baseFade * topBreak * edgeSoft * faceClearance * tongues;

// Saturated Ghost Rider blue hellfire color ramp (calibrated for 4 additive shells -> vivid blue, never flat white blob)
vec3 deepCobalt  = vec3(0.01, 0.12, 0.95);
vec3 blazeBlue   = vec3(0.03, 0.46, 1.00);
vec3 cyanCore    = vec3(0.24, 0.88, 1.00);
vec3 whiteHot    = vec3(0.84, 0.98, 1.00);

vec3 flameColor = mix(deepCobalt, blazeBlue, smoothstep(0.06, 0.42, heat));
flameColor = mix(flameColor, cyanCore, smoothstep(0.42, 0.76, heat));
flameColor = mix(flameColor, whiteHot, smoothstep(0.76, 0.98, heat));

diffuseColor.rgb = vec3(0.0);
diffuseColor.a = clamp(density * 0.52, 0.0, 1.0);
totalEmissiveRadiance = flameColor * density * (0.58 + 0.62 * innerCore * (1.0 - h * 0.5)) * flicker;`,
      )
  }
}

function installSocketFireShader(mat: MeshStandardMaterial): void {
  const uniforms: HellfireUniforms = {
    uHellfireTime: { value: 0 },
    uFlameDrag: { value: new Vector3(0, 0, 0) },
  }
  mat.userData._hellfireUniforms = uniforms
  mat.customProgramCacheKey = () => 'hellfire-socket-v1'
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHellfireTime = uniforms.uHellfireTime

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uHellfireTime;
varying vec2 vHellfireUv;
varying vec3 vFlameLocalPos;
varying vec3 vFlameViewNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
float h = clamp(uv.x, 0.0, 1.0);
vHellfireUv = vec2(uv.y, h);
float bend = h * h;
float t = uHellfireTime;
float wx = sin(t * 17.5 - h * 7.5 + position.x * 48.0 + position.z * 30.0);
float wz = cos(t * 19.0 - h * 8.5 - position.y * 38.0 + position.x * 32.0);
float surge = sin(t * 21.0 + position.x * 32.0) * 0.55 + cos(t * 31.0 + position.y * 24.0) * 0.45;
transformed.x += wx * 0.011 * bend;
transformed.z += wz * 0.006 * bend;
transformed.y += (0.010 * surge + 0.0045 * sin(t * 14.0)) * h;
vFlameLocalPos = transformed;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
vFlameViewNormal = normalize(normalMatrix * objectNormal);`,
      )

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HELLFIRE_FRAG_NOISE_GLSL}`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float t = uHellfireTime;
float h = clamp(vHellfireUv.y, 0.0, 1.0);

// Fast miniature upward-roaring 3D fire field inside the eye sockets & mouth
vec3 sp = vFlameLocalPos * vec3(37.0, 18.5, 37.0);
vec3 curl = vec3(
  sin(sp.y * 1.8 - t * 9.0 + sp.z * 0.9),
  0.0,
  cos(sp.y * 1.7 - t * 8.5 - sp.x * 0.9)
) * (0.28 + 0.65 * h);

float f1 = hellfireFbm3(sp + curl + vec3(0.0, -t * 7.2, 0.0));
float f2 = hellfireFbm3(sp * 2.1 - curl * 0.6 + vec3(2.7, -t * 11.4, -1.9));
float fireField = f1 * 0.62 + f2 * 0.38;

float ndv = abs(dot(normalize(vFlameViewNormal), normalize(vViewPosition)));
float edgeSoft = mix(smoothstep(0.04, 0.34, ndv), smoothstep(0.08, 0.52, ndv), h);

float flameEnergy = fireField + (1.0 - pow(h, 0.68)) * 0.62;
float tongues = smoothstep(0.42 + h * 0.36, 0.64 + h * 0.28, flameEnergy);
float tipFade = 1.0 - smoothstep(0.62, 0.99, h + (0.52 - fireField) * 0.48);

float coreHot = clamp((1.0 - h * 1.45) * 0.64 + (fireField - 0.38) * 0.72, 0.0, 1.0);
float flicker = 0.88 + 0.18 * sin(t * 21.0 + vFlameLocalPos.x * 32.0) + 0.10 * cos(t * 34.0 - vFlameLocalPos.y * 24.0);
float density = tipFade * edgeSoft * tongues;

// Rich saturated blue-cyan hellfire gradient matching the head crown without blowing out to flat white
vec3 deepCobalt  = vec3(0.01, 0.14, 1.00);
vec3 blazeBlue   = vec3(0.03, 0.48, 1.00);
vec3 cyanCore    = vec3(0.18, 0.86, 1.00);
vec3 whiteHot    = vec3(0.68, 0.97, 1.00);

vec3 flameColor = mix(deepCobalt, blazeBlue, smoothstep(0.05, 0.42, coreHot));
flameColor = mix(flameColor, cyanCore, smoothstep(0.42, 0.78, coreHot));
flameColor = mix(flameColor, whiteHot, smoothstep(0.78, 0.98, coreHot));

diffuseColor.rgb = vec3(0.0);
diffuseColor.a = clamp(density * 0.72, 0.0, 1.0);
totalEmissiveRadiance = flameColor * density * (0.76 + 0.62 * (1.0 - h)) * flicker;`,
      )
  }
}

function installSpectralVfxShader(mat: MeshStandardMaterial, isPillar: boolean): void {
  const uniforms: HellfireUniforms = {
    uHellfireTime: { value: 0 },
    uFlameDrag: { value: new Vector3(0, 0, 0) },
  }
  mat.userData._hellfireUniforms = uniforms
  mat.customProgramCacheKey = () => (isPillar ? 'spectral-vfx-pillar-v1' : 'spectral-vfx-slash-v1')
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uHellfireTime = uniforms.uHellfireTime

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uHellfireTime;
varying vec2 vHellfireUv;
varying vec3 vFlameLocalPos;
varying vec3 vFlameViewNormal;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vHellfireUv = uv;
float t = uHellfireTime;
// Subtle living energy ripple along the slash ribbon / skill pillar
float ripple = sin(position.x * 7.5 + position.y * 6.0 - t * 14.0) * 0.014
             + cos(position.z * 8.5 - t * 18.0) * 0.010;
transformed += objectNormal * ripple;
vFlameLocalPos = transformed;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
vFlameViewNormal = normalize(normalMatrix * objectNormal);`,
      )

    const fragBody = isPillar
      ? `#include <emissivemap_fragment>
float t = uHellfireTime;
// Pillar height strictly from local Y (immune to glTF UV V-flip)
float h = clamp(vFlameLocalPos.y / 1.85, 0.0, 1.0);
float u = vHellfireUv.x;

// Swirling rising spectral vortex noise
vec3 sp = vec3(vFlameLocalPos.x * 4.6, vFlameLocalPos.y * 2.2 - t * 4.8, vFlameLocalPos.z * 4.6);
float n1 = hellfireFbm3(sp);
float n2 = hellfireFbm3(sp * 2.1 + vec3(2.4, -t * 7.2, -1.7));
float energy = n1 * 0.62 + n2 * 0.38;

// Soft edge Fresnel feathering & vertical base/top fade so pillar blends smoothly into dark arena
float ndv = abs(dot(normalize(vFlameViewNormal), normalize(vViewPosition)));
float edgeSoft = smoothstep(0.05, 0.55, ndv);
float vertFade = smoothstep(0.0, 0.14, h) * (1.0 - smoothstep(0.48, 1.0, h));
float wisps = smoothstep(0.28 + h * 0.22, 0.72 + h * 0.18, energy + 0.18 * (1.0 - h));
float streaks = smoothstep(0.50, 0.82, sin(u * 18.84955 + t * 5.0 + n1 * 4.2) * 0.5 + 0.5);

float alpha = vertFade * edgeSoft * (wisps * 0.68 + streaks * wisps * 0.36);
float hot = clamp((energy - 0.35) * 1.25 + streaks * 0.32 - h * 0.35, 0.0, 1.0);

vec3 deepViolet = vec3(0.26, 0.07, 0.80);
vec3 electricBlue = vec3(0.04, 0.44, 1.00);
vec3 iceCyan = vec3(0.32, 0.90, 1.00);
vec3 col = mix(deepViolet, electricBlue, smoothstep(0.08, 0.52, hot));
col = mix(col, iceCyan, smoothstep(0.52, 0.94, hot));

diffuseColor.rgb = vec3(0.0);
diffuseColor.a = clamp(alpha * 0.68, 0.0, 0.78);
totalEmissiveRadiance = col * alpha * 0.92;`
      : `#include <emissivemap_fragment>
float t = uHellfireTime;
float u = clamp(vHellfireUv.x, 0.0, 1.0);
// Symmetric cross-ribbon mask (sin(PI * v) is 0 at both v=0 and v=1 -> immune to UV V-flip!)
float across = sin(clamp(vHellfireUv.y, 0.0, 1.0) * 3.14159265);
float acrossSoft = smoothstep(0.0, 0.52, across);

// Sweeping arc trail taper: soft fade at tail (u->0), crisp crescent crest near head (u~0.78), feathered tip (u->1)
float alongFade = smoothstep(0.0, 0.42, u) * (1.0 - smoothstep(0.84, 1.0, u));

// Flowing 3D energy streaks racing along the slash crescent
vec3 sp = vec3(vFlameLocalPos.x * 5.2, vFlameLocalPos.y * 5.2, vFlameLocalPos.z * 5.2)
        + vec3(-t * 4.5, -t * 3.2, t * 4.0);
float n1 = hellfireFbm3(sp);
float n2 = hellfireFbm3(sp * 2.25 + vec3(3.1, -t * 6.5, -2.1));
float energy = n1 * 0.60 + n2 * 0.40;

// Soft feathered energy bands so dark background, pedestal, and armor show through clearly
float wisps = smoothstep(0.26, 0.74, energy + across * 0.24);
float coreEdge = pow(across, 2.2) * smoothstep(0.35, 0.85, u);
float alpha = acrossSoft * alongFade * (wisps * 0.74 + coreEdge * 0.34);

float heat = clamp(coreEdge * 0.72 + (energy - 0.34) * 1.15, 0.0, 1.0);
vec3 deepViolet = vec3(0.30, 0.08, 0.86);
vec3 electricBlue = vec3(0.04, 0.46, 1.00);
vec3 iceCyan = vec3(0.36, 0.92, 1.00);

vec3 col = mix(deepViolet, electricBlue, smoothstep(0.10, 0.54, heat));
col = mix(col, iceCyan, smoothstep(0.54, 0.95, heat));

diffuseColor.rgb = vec3(0.0);
diffuseColor.a = clamp(alpha * 0.66, 0.0, 0.76);
totalEmissiveRadiance = col * alpha * 0.88;`

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${HELLFIRE_FRAG_NOISE_GLSL}`)
      .replace('#include <emissivemap_fragment>', fragBody)
  }
}

function getOrInitHellfirePhysics(root: Object3D): HellfirePhysicsState {
  const existing = root.userData._hellfirePhysics as HellfirePhysicsState | undefined
  if (existing) return existing
  const state: HellfirePhysicsState = {
    flameBone: root.getObjectByName('FlameCrown') ?? null,
    prevWorldPos: new Vector3(),
    hasPrevPos: false,
    smoothDragWorld: new Vector3(),
  }
  root.userData._hellfirePhysics = state
  return state
}

export function updateHellfireMaterials(
  root: Object3D | null,
  elapsedTime: number,
  delta = 0,
): void {
  if (!root) return
  const physics = getOrInitHellfirePhysics(root)
  _tmpLocalDrag.set(0, 0, 0)

  if (physics.flameBone && physics.flameBone.parent) {
    // Ensure Head / parent bone world transforms reflect the latest animation pose
    root.updateMatrixWorld(true)
    physics.flameBone.parent.getWorldQuaternion(_tmpParentQuat)

    // Keep FlameCrown strictly upright along World +Y (cancels pitch & roll tilt),
    // while preserving horizontal yaw so face clearance stays aligned with the skull's facing direction
    _tmpForward.set(0, 0, 1).applyQuaternion(_tmpParentQuat)
    _tmpForward.y = 0
    const yaw = _tmpForward.lengthSq() > 1e-5 ? Math.atan2(_tmpForward.x, _tmpForward.z) : 0
    _tmpTargetWorldQuat.setFromAxisAngle(WORLD_UP, yaw)

    physics.flameBone.quaternion.copy(_tmpParentQuat).invert().multiply(_tmpTargetWorldQuat)
    physics.flameBone.updateMatrixWorld(true)

    // Compute world-space skull velocity so rising flames trail organically opposite to motion
    physics.flameBone.getWorldPosition(_tmpWorldPos)
    if (physics.hasPrevPos && delta > 1e-4) {
      _tmpVel.copy(_tmpWorldPos).sub(physics.prevWorldPos).divideScalar(delta)
      const speed = _tmpVel.length()
      if (speed > 2.8) {
        _tmpVel.multiplyScalar(2.8 / speed)
      }
      _tmpTargetDrag.set(-_tmpVel.x * 0.14, -_tmpVel.y * 0.08, -_tmpVel.z * 0.14)
      const damp = 1 - Math.exp(-delta * 10.5)
      physics.smoothDragWorld.lerp(_tmpTargetDrag, damp)
    } else if (delta <= 0) {
      physics.smoothDragWorld.set(0, 0, 0)
    }
    physics.prevWorldPos.copy(_tmpWorldPos)
    physics.hasPrevPos = true

    _tmpInvTargetQuat.copy(_tmpTargetWorldQuat).invert()
    _tmpLocalDrag.copy(physics.smoothDragWorld).applyQuaternion(_tmpInvTargetQuat)
  }

  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of mats) {
      if (mat instanceof Material) {
        const uniforms = mat.userData._hellfireUniforms as HellfireUniforms | undefined
        if (uniforms) {
          uniforms.uHellfireTime.value = elapsedTime
          uniforms.uFlameDrag.value.copy(_tmpLocalDrag)
        }
      }
    }
  })
}

function resolveGlbFetchUrl(url: string): string {
  const base =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL
      ? ((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/')
      : '/'
  if (!url.startsWith('/') || base === '/' || url.startsWith(base)) {
    return url
  }
  return `${base.replace(/\/$/, '')}${url}`
}

export function loadGlbAsset(url: string): Promise<GLTF> {
  const resolvedUrl = resolveGlbFetchUrl(url)
  const existing = gltfPromiseCache.get(resolvedUrl)
  if (existing) return existing

  const promise = new Promise<GLTF>((resolve, reject) => {
    sharedLoader.load(resolvedUrl, resolve, undefined, (err) => {
      gltfPromiseCache.delete(resolvedUrl)
      reject(err instanceof Error ? err : new Error(String(err)))
    })
  })
  gltfPromiseCache.set(resolvedUrl, promise)
  return promise
}

export function loadBuildingManifest(): Promise<NormalizedBuildingModelMeta[]> {
  if (buildingManifestPromise) return buildingManifestPromise
  const manifestUrl = resolveGlbFetchUrl('/models/buildings/manifest.json')
  buildingManifestPromise = fetch(manifestUrl, { cache: 'no-store' })
    .then((res) => (res.ok ? (res.json() as Promise<unknown>) : []))
    .then((raw) => normalizeBuildingManifest(raw))
    .catch(() => [])
  return buildingManifestPromise
}

export function resetBuildingManifestCache(): void {
  buildingManifestPromise = null
}

export function loadEnvironmentManifest(): Promise<NormalizedEnvironmentKitMeta[]> {
  if (environmentManifestPromise) return environmentManifestPromise
  const manifestUrl = resolveGlbFetchUrl('/models/environment/manifest.json')
  environmentManifestPromise = fetch(manifestUrl, { cache: 'no-store' })
    .then((res) => (res.ok ? (res.json() as Promise<unknown>) : []))
    .then((raw) => normalizeEnvironmentManifest(raw))
    .catch(() => [])
  return environmentManifestPromise
}

export function resetEnvironmentManifestCache(): void {
  environmentManifestPromise = null
}

function disposeMaterialTextures(mat: Material, disposedTextures: Set<Texture>): void {
  const rec = mat as unknown as Record<string, unknown>
  const textureKeys = [
    'map',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'emissiveMap',
    'aoMap',
    'alphaMap',
    'bumpMap',
    'displacementMap',
    'lightMap',
  ]
  for (const key of textureKeys) {
    const tex = rec[key]
    if (tex && typeof tex === 'object' && 'dispose' in tex && typeof tex.dispose === 'function') {
      const texture = tex as Texture
      if (!disposedTextures.has(texture)) {
        disposedTextures.add(texture)
        texture.dispose()
      }
    }
  }
  const origNormal = mat.userData?._origNormalMap as Texture | null | undefined
  if (origNormal && !disposedTextures.has(origNormal)) {
    disposedTextures.add(origNormal)
    origNormal.dispose()
  }
}

export function disposeGlbResources(root: Object3D): void {
  const disposedGeos = new Set<object>()
  const disposedMats = new Set<Material>()
  const disposedTextures = new Set<Texture>()

  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    if (obj.geometry && !disposedGeos.has(obj.geometry)) {
      disposedGeos.add(obj.geometry)
      obj.geometry.dispose()
    }
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
    for (const mat of mats) {
      if (mat instanceof Material && !disposedMats.has(mat)) {
        disposedMats.add(mat)
        disposeMaterialTextures(mat, disposedTextures)
        mat.dispose()
      }
    }
  })
}

export function acquireBuildingGlbAsset(url: string): Promise<GLTF> {
  const resolvedUrl = resolveGlbFetchUrl(url)
  const pendingTimer = gltfEvictTimers.get(resolvedUrl)
  if (pendingTimer !== undefined) {
    clearTimeout(pendingTimer)
    gltfEvictTimers.delete(resolvedUrl)
  }
  gltfRefCounts.set(resolvedUrl, (gltfRefCounts.get(resolvedUrl) ?? 0) + 1)
  return loadGlbAsset(resolvedUrl).catch((err) => {
    releaseBuildingGlbAsset(resolvedUrl, false)
    throw err
  })
}

export function releaseBuildingGlbAsset(url: string, evictIfUnused = true): void {
  const resolvedUrl = resolveGlbFetchUrl(url)
  const nextCount = Math.max(0, (gltfRefCounts.get(resolvedUrl) ?? 0) - 1)
  if (nextCount > 0) {
    gltfRefCounts.set(resolvedUrl, nextCount)
    return
  }
  gltfRefCounts.delete(resolvedUrl)
  if (!evictIfUnused) return

  const existingTimer = gltfEvictTimers.get(resolvedUrl)
  if (existingTimer !== undefined) {
    clearTimeout(existingTimer)
  }
  const timer = setTimeout(() => {
    gltfEvictTimers.delete(resolvedUrl)
    if ((gltfRefCounts.get(resolvedUrl) ?? 0) > 0) return
    const promise = gltfPromiseCache.get(resolvedUrl)
    if (!promise) return
    gltfPromiseCache.delete(resolvedUrl)
    void promise
      .then((gltf) => {
        disposeGlbResources(gltf.scene)
      })
      .catch(() => {
        // Failed loads are already evicted cleanly
      })
  }, 0)
  gltfEvictTimers.set(resolvedUrl, timer)
}

function tuneClonedMaterial(mat: Material): void {
  if (!(mat instanceof MeshStandardMaterial)) return
  mat.userData._origNormalMap = mat.normalMap ?? null
  if (ADDITIVE_VFX_MATERIAL_NAMES.has(mat.name)) {
    mat.transparent = true
    mat.blending = AdditiveBlending
    mat.depthWrite = false
    mat.side = DoubleSide
  }
  if (HELLFIRE_ANIMATED_MATERIALS.has(mat.name)) {
    installHellfireShader(mat)
  } else if (mat.name === 'Mat_CyanEyeGlow') {
    installSocketFireShader(mat)
  } else if (mat.name === 'Mat_VfxMagentaCyan') {
    installSpectralVfxShader(mat, false)
  } else if (mat.name === 'Mat_VfxCyanCore') {
    installSpectralVfxShader(mat, true)
  }
  mat.envMapIntensity = mat.metalness >= 0.35 ? 1.35 : 0.6
  mat.needsUpdate = true
}

function tuneBuildingMaterial(mat: Material): void {
  if (!(mat instanceof MeshStandardMaterial)) return
  mat.userData._origColor = mat.color.clone()
  mat.userData._origEmissive = mat.emissive.clone()
  mat.userData._origEmissiveIntensity = mat.emissiveIntensity
  mat.userData._origNormalMap = mat.normalMap ?? null
  // Keep doorway/lantern emissive materials gently luminous without overpowering Citadel sun
  if (/Emissive/i.test(mat.name) && mat.emissiveIntensity < 0.85) {
    mat.emissive.copy(mat.color)
    mat.emissiveIntensity = 0.85
    mat.userData._origEmissive = mat.emissive.clone()
    mat.userData._origEmissiveIntensity = mat.emissiveIntensity
  }
  mat.needsUpdate = true
}

export function cloneGlbSceneWithMaterials(source: Object3D): Object3D {
  const cloned = cloneSkeletonScene(source)
  const clonedMaterialMap = new Map<Material, Material>()

  const cloneMat = (mat: Material): Material => {
    const existing = clonedMaterialMap.get(mat)
    if (existing) return existing
    const next = mat.clone()
    tuneClonedMaterial(next)
    clonedMaterialMap.set(mat, next)
    return next
  }

  cloned.traverse((obj) => {
    if (obj instanceof Mesh) {
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => cloneMat(m))
      } else if (obj.material instanceof Material) {
        obj.material = cloneMat(obj.material)
      }
    }
  })

  return cloned
}

export function cloneBuildingGlbScene(source: Object3D): Object3D {
  const cloned = source.clone(true)
  const clonedMaterialMap = new Map<Material, Material>()

  const cloneMat = (mat: Material): Material => {
    const existing = clonedMaterialMap.get(mat)
    if (existing) return existing
    const next = mat.clone()
    tuneBuildingMaterial(next)
    clonedMaterialMap.set(mat, next)
    return next
  }

  cloned.traverse((obj) => {
    if (obj instanceof Mesh) {
      if (Array.isArray(obj.material)) {
        obj.material = obj.material.map((m) => cloneMat(m))
      } else if (obj.material instanceof Material) {
        obj.material = cloneMat(obj.material)
      }
    }
  })

  return cloned
}

const _tmpSeasonColor = new Color()
const _tmpSelectTint = new Color('#5c4114')
const _tmpHoverTint = new Color('#3f2e12')

export interface BuildingGlbStateOptions {
  quality: GraphicsQuality
  season: Season
  showCourtyard: boolean
  showSnow?: boolean
  highlighted: boolean
  selected: boolean
}

export function applyBuildingGlbState(
  root: Object3D,
  options: BuildingGlbStateOptions,
): GlbLodStats {
  _tmpSeasonColor.set(getBuildingSeasonTint(options.season))
  let totalMeshes = 0
  let visibleMeshes = 0
  let totalTriangles = 0
  let visibleTriangles = 0

  const updateMat = (mat: Material): void => {
    if (!(mat instanceof MeshStandardMaterial)) return
    const origColor = mat.userData._origColor as Color | undefined
    const origEmissive = mat.userData._origEmissive as Color | undefined
    const origIntensity = mat.userData._origEmissiveIntensity as number | undefined
    if (origColor) {
      mat.color.copy(origColor).multiply(_tmpSeasonColor)
    }
    if (origEmissive !== undefined && origIntensity !== undefined) {
      if (options.selected) {
        mat.emissive.copy(origEmissive).add(_tmpSelectTint)
        mat.emissiveIntensity = Math.max(origIntensity, 0.42)
      } else if (options.highlighted) {
        mat.emissive.copy(origEmissive).add(_tmpHoverTint)
        mat.emissiveIntensity = Math.max(origIntensity, 0.28)
      } else {
        mat.emissive.copy(origEmissive)
        mat.emissiveIntensity = origIntensity
      }
    }
  }

  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    const visible = shouldShowBuildingPart(obj.name, {
      season: options.season,
      showCourtyard: options.showCourtyard,
      showSnow: options.showSnow,
    })
    obj.visible = visible
    obj.castShadow = visible && getBuildingGlbCastShadow(obj.name, options.quality)
    obj.receiveShadow = true

    const tris = countMeshTriangles(obj)
    totalMeshes += 1
    totalTriangles += tris
    if (visible) {
      visibleMeshes += 1
      visibleTriangles += tris
    }

    if (Array.isArray(obj.material)) {
      for (const m of obj.material) updateMat(m)
    } else if (obj.material instanceof Material) {
      updateMat(obj.material)
    }
  })

  return { visibleMeshes, totalMeshes, visibleTriangles, totalTriangles }
}

export function disposeClonedGlbScene(root: Object3D): void {
  const disposed = new Set<Material>()
  root.traverse((obj) => {
    if (obj instanceof Mesh) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const mat of mats) {
        if (mat instanceof Material && !disposed.has(mat)) {
          disposed.add(mat)
          mat.dispose()
        }
      }
    }
  })
}

export interface GlbLodStats {
  visibleMeshes: number
  totalMeshes: number
  visibleTriangles: number
  totalTriangles: number
}

function countMeshTriangles(mesh: Mesh): number {
  const pos = mesh.geometry.getAttribute('position')
  if (mesh.geometry.index) {
    return Math.round(mesh.geometry.index.count / 3)
  }
  return pos ? Math.round(pos.count / 3) : 0
}

function hasExclusiveLodHierarchy(root: Object3D): boolean {
  let found = false
  root.traverse((obj) => {
    if (!found && obj instanceof Mesh && classifyExclusiveLodNode(obj.name) !== null) {
      found = true
    }
  })
  return found
}

function updateMaterialForLod(mat: Material, flatShading: boolean): void {
  if (!(mat instanceof MeshStandardMaterial)) return
  const origNormal = (mat.userData._origNormalMap as Texture | null | undefined) ?? null
  const targetNormal = flatShading ? null : origNormal

  if (mat.flatShading !== flatShading || mat.normalMap !== targetNormal) {
    mat.flatShading = flatShading
    mat.normalMap = targetNormal
    mat.needsUpdate = true
  }
}

export function applyLodToGlbRoot(root: Object3D, quality: GraphicsQuality): GlbLodStats {
  const lod = getLodProfile(quality)
  const flatShading = lod.textureSize === 0
  const exclusiveMode = hasExclusiveLodHierarchy(root)
  let totalMeshes = 0
  let visibleMeshes = 0
  let totalTriangles = 0
  let visibleTriangles = 0

  const visit = (node: Object3D, parentVisible: boolean) => {
    const showSelf = exclusiveMode
      ? shouldShowExclusiveLodNode(node.name, quality)
      : shouldShowGlbNodeForLod(node.name, quality)
    node.visible = showSelf
    const effectiveVisible = parentVisible && showSelf

    if (node instanceof Mesh) {
      const tris = countMeshTriangles(node)
      totalMeshes += 1
      totalTriangles += tris
      if (effectiveVisible) {
        visibleMeshes += 1
        visibleTriangles += tris
      }
      node.castShadow = shouldCastShadowForGlbNode(node.name, quality)
      if (Array.isArray(node.material)) {
        for (const m of node.material) {
          updateMaterialForLod(m, flatShading)
        }
      } else if (node.material instanceof Material) {
        updateMaterialForLod(node.material, flatShading)
      }
    }

    for (const child of node.children) {
      visit(child, effectiveVisible)
    }
  }

  visit(root, true)
  return { visibleMeshes, totalMeshes, visibleTriangles, totalTriangles }
}

export function advanceAnimationMixer(
  mixer: AnimationMixer | null,
  delta: number,
  speed: number,
): void {
  if (!mixer) return
  const clampedDelta = Math.min(0.1, Math.max(0, delta))
  mixer.update(clampedDelta * speed)
}

export function installStudioEnvironment(gl: WebGLRenderer, targetScene: Scene): () => void {
  const envScene = new Scene()
  envScene.background = new Color('#160e2e')

  const panels: Array<{
    pos: [number, number, number]
    rot: [number, number, number]
    size: [number, number]
    color: string
  }> = [
    { pos: [0, 6, 1], rot: [Math.PI / 2, 0, 0], size: [8, 8], color: '#fff3e8' },
    { pos: [-6, 2.5, -2.5], rot: [0, Math.PI / 2, 0], size: [6, 6], color: '#58ecff' },
    { pos: [6, 2.2, 1.5], rot: [0, -Math.PI / 2, 0], size: [6, 6], color: '#d874ff' },
    { pos: [0, 1.8, 6.5], rot: [0, Math.PI, 0], size: [7, 5], color: '#bca6ff' },
    { pos: [0, -5, 0], rot: [-Math.PI / 2, 0, 0], size: [10, 10], color: '#2b1854' },
  ]

  const tempGeos: PlaneGeometry[] = []
  const tempMats: MeshBasicMaterial[] = []
  for (const panel of panels) {
    const geo = new PlaneGeometry(panel.size[0], panel.size[1])
    const mat = new MeshBasicMaterial({ color: panel.color })
    const mesh = new Mesh(geo, mat)
    mesh.position.set(...panel.pos)
    mesh.rotation.set(...panel.rot)
    envScene.add(mesh)
    tempGeos.push(geo)
    tempMats.push(mat)
  }

  const pmrem = new PMREMGenerator(gl)
  const envRT = pmrem.fromScene(envScene, 0.04)
  const prevEnv = targetScene.environment
  targetScene.environment = envRT.texture

  for (const geo of tempGeos) geo.dispose()
  for (const mat of tempMats) mat.dispose()
  pmrem.dispose()

  return () => {
    if (targetScene.environment === envRT.texture) {
      targetScene.environment = prevEnv
    }
    envRT.dispose()
  }
}

export function installCitadelEnvironment(
  gl: WebGLRenderer,
  targetScene: Scene,
  palette: { sky: string; sunColor: string; hemiSky: string; hemiGround: string },
): () => void {
  const envScene = new Scene()
  envScene.background = new Color(palette.hemiSky)

  const panels: Array<{
    pos: [number, number, number]
    rot: [number, number, number]
    size: [number, number]
    color: string
  }> = [
    { pos: [0, 7, 0], rot: [Math.PI / 2, 0, 0], size: [18, 18], color: palette.hemiSky },
    {
      pos: [5, 5.5, 5],
      rot: [Math.PI / 3, -Math.PI / 4, 0],
      size: [8, 8],
      color: palette.sunColor,
    },
    { pos: [-8, 2.5, 0], rot: [0, Math.PI / 2, 0], size: [14, 10], color: palette.sky },
    { pos: [8, 2.5, 0], rot: [0, -Math.PI / 2, 0], size: [14, 10], color: palette.sky },
    { pos: [0, 2.5, 8], rot: [0, Math.PI, 0], size: [14, 10], color: palette.hemiSky },
    { pos: [0, -6, 0], rot: [-Math.PI / 2, 0, 0], size: [20, 20], color: palette.hemiGround },
  ]

  const tempGeos: PlaneGeometry[] = []
  const tempMats: MeshBasicMaterial[] = []
  for (const panel of panels) {
    const geo = new PlaneGeometry(panel.size[0], panel.size[1])
    const mat = new MeshBasicMaterial({ color: panel.color })
    const mesh = new Mesh(geo, mat)
    mesh.position.set(...panel.pos)
    mesh.rotation.set(...panel.rot)
    envScene.add(mesh)
    tempGeos.push(geo)
    tempMats.push(mat)
  }

  const pmrem = new PMREMGenerator(gl)
  const envRT = pmrem.fromScene(envScene, 0.04)
  const prevEnv = targetScene.environment
  const prevIntensity = targetScene.environmentIntensity
  targetScene.environment = envRT.texture
  targetScene.environmentIntensity = 0.72

  for (const geo of tempGeos) geo.dispose()
  for (const mat of tempMats) mat.dispose()
  pmrem.dispose()

  return () => {
    if (targetScene.environment === envRT.texture) {
      targetScene.environment = prevEnv
      targetScene.environmentIntensity = prevIntensity
    }
    envRT.dispose()
  }
}
