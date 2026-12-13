import {
  AdditiveBlending,
  AnimationMixer,
  Color,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PMREMGenerator,
  PlaneGeometry,
  Scene,
} from 'three'
import type { Texture, WebGLRenderer } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { GraphicsQuality } from '../game/settings.ts'
import { shouldCastShadowForGlbNode, shouldShowGlbNodeForLod } from './characterModels.ts'
import { getLodProfile } from './lod.ts'

const gltfPromiseCache = new Map<string, Promise<GLTF>>()
const sharedLoader = new GLTFLoader()

const ADDITIVE_VFX_MATERIAL_NAMES = new Set([
  'Mat_AuraRay',
  'Mat_AuraHalo',
  'Mat_SlashWhite',
  'Mat_SlashPink',
  'Mat_SlashViolet',
  'Mat_CyanEyeGlow',
])

export function loadGlbAsset(url: string): Promise<GLTF> {
  const existing = gltfPromiseCache.get(url)
  if (existing) return existing

  const promise = new Promise<GLTF>((resolve, reject) => {
    sharedLoader.load(url, resolve, undefined, (err) => {
      gltfPromiseCache.delete(url)
      reject(err instanceof Error ? err : new Error(String(err)))
    })
  })
  gltfPromiseCache.set(url, promise)
  return promise
}

function tuneClonedMaterial(mat: Material): void {
  if (!(mat instanceof MeshStandardMaterial)) return
  mat.userData._origNormalMap = mat.normalMap ?? null
  if (ADDITIVE_VFX_MATERIAL_NAMES.has(mat.name)) {
    mat.blending = AdditiveBlending
  }
  mat.envMapIntensity = mat.metalness >= 0.35 ? 1.35 : 0.6
  mat.needsUpdate = true
}

export function cloneGlbSceneWithMaterials(source: Object3D): Object3D {
  const cloned = source.clone(true)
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
  let totalMeshes = 0
  let visibleMeshes = 0

  const visit = (node: Object3D, parentVisible: boolean) => {
    const showSelf = shouldShowGlbNodeForLod(node.name, quality)
    node.visible = showSelf
    const effectiveVisible = parentVisible && showSelf

    if (node instanceof Mesh) {
      totalMeshes += 1
      if (effectiveVisible) {
        visibleMeshes += 1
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
  return { visibleMeshes, totalMeshes }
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
