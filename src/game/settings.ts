export type Language = 'vi' | 'en'

export type GraphicsQuality = 'high' | 'medium' | 'low'

export type CutsceneMode = 'all' | 'allies-boss' | 'off'

export interface GameSettings {
  language: Language
  graphics: GraphicsQuality
  cutsceneMode: CutsceneMode
  sfxEnabled: boolean
  ambienceEnabled: boolean
  masterVolume: number
  muted: boolean
}

export interface GraphicsPreset {
  id: GraphicsQuality
  labelVi: string
  labelEn: string
  descriptionVi: string
  descriptionEn: string
  shadowMapSize: number
  dpr: [number, number]
  useProceduralTextures: boolean
  particleCount: number
  showClouds: boolean
  showLanternGlow: boolean
  showPatrolGuards: boolean
  showChimneySmoke: boolean
  swayFoliage: boolean
  cameraShakeScale: number
}

export const SETTINGS_STORAGE_KEY = 'ngoalong-web3d-settings-v1'

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'vi',
  graphics: 'high',
  cutsceneMode: 'all',
  sfxEnabled: true,
  ambienceEnabled: true,
  masterVolume: 70,
  muted: false,
}

export const GRAPHICS_PRESETS: Record<GraphicsQuality, GraphicsPreset> = {
  high: {
    id: 'high',
    labelVi: 'Cao',
    labelEn: 'High',
    descriptionVi:
      'Đầy đủ chi tiết 3D (chất liệu 256px, đội hình tối đa 5 lính/ô): lính tuần tra, khói lò xưởng, mây trôi, đèn lồng, hạt theo mùa & bóng 2048px.',
    descriptionEn:
      'Full 3D detail (256px textures, up to 5 soldiers per squad): patrolling guards, forge smoke, drifting clouds, warm lanterns, seasonal particles & 2048px shadows.',
    shadowMapSize: 2048,
    dpr: [1, 2],
    useProceduralTextures: true,
    particleCount: 90,
    showClouds: true,
    showLanternGlow: true,
    showPatrolGuards: true,
    showChimneySmoke: true,
    swayFoliage: true,
    cameraShakeScale: 1.0,
  },
  medium: {
    id: 'medium',
    labelVi: 'Trung Bình',
    labelEn: 'Medium',
    descriptionVi:
      'Cân bằng mượt mà (chất liệu 128px, đội hình tối đa 3 lính/ô): kiến trúc 2 tầng, mây trôi, đèn lồng, cây đung đưa, hạt vừa phải & bóng 1024px.',
    descriptionEn:
      'Balanced 3D detail (128px textures, up to 3 soldiers per squad): 2-tier architecture, drifting clouds, warm lanterns, swaying foliage, moderate particles & 1024px shadows.',
    shadowMapSize: 1024,
    dpr: [1, 1.5],
    useProceduralTextures: true,
    particleCount: 45,
    showClouds: true,
    showLanternGlow: true,
    showPatrolGuards: false,
    showChimneySmoke: false,
    swayFoliage: true,
    cameraShakeScale: 0.75,
  },
  low: {
    id: 'low',
    labelVi: 'Thấp',
    labelEn: 'Low',
    descriptionVi:
      'Tối ưu hiệu năng nhẹ nhất (hình khối đơn sắc tối giản, tối đa 2 lính/ô): giảm hạt thời tiết, tắt mây/lính tuần tra & bóng 512px.',
    descriptionEn:
      'Lightest performance preset (flat-shaded low-poly meshes, up to 2 soldiers per squad): reduced particles, clouds/guards disabled & 512px shadows.',
    shadowMapSize: 512,
    dpr: [1, 1],
    useProceduralTextures: false,
    particleCount: 16,
    showClouds: false,
    showLanternGlow: false,
    showPatrolGuards: false,
    showChimneySmoke: false,
    swayFoliage: false,
    cameraShakeScale: 0.4,
  },
}

export function loadSettings(): GameSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_SETTINGS }
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<GameSettings>
    const language: Language =
      parsed.language === 'vi' || parsed.language === 'en'
        ? parsed.language
        : DEFAULT_SETTINGS.language
    const graphics: GraphicsQuality =
      parsed.graphics === 'high' || parsed.graphics === 'medium' || parsed.graphics === 'low'
        ? parsed.graphics
        : DEFAULT_SETTINGS.graphics
    const cutsceneMode: CutsceneMode =
      parsed.cutsceneMode === 'all' ||
      parsed.cutsceneMode === 'allies-boss' ||
      parsed.cutsceneMode === 'off'
        ? parsed.cutsceneMode
        : DEFAULT_SETTINGS.cutsceneMode
    const masterVolume =
      typeof parsed.masterVolume === 'number' && Number.isFinite(parsed.masterVolume)
        ? Math.max(0, Math.min(100, Math.round(parsed.masterVolume)))
        : DEFAULT_SETTINGS.masterVolume

    return {
      language,
      graphics,
      cutsceneMode,
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : true,
      ambienceEnabled: typeof parsed.ambienceEnabled === 'boolean' ? parsed.ambienceEnabled : true,
      masterVolume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : false,
    }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // Ignore storage errors
  }
}
