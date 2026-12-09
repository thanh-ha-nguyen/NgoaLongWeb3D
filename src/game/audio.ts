import { DEFAULT_SETTINGS } from './settings.ts'
import type { GameSettings } from './settings.ts'
import type { DamageChannel, TroopClass } from './types.ts'

const CITADEL_PENTATONIC_HZ = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33]

class ProceduralSoundEngine {
  private ctx: AudioContext | null = null
  private masterGain: GainNode | null = null
  private sfxGain: GainNode | null = null
  private ambienceGain: GainNode | null = null
  private waterGain: GainNode | null = null
  private waterFilter: BiquadFilterNode | null = null
  private settings: GameSettings = { ...DEFAULT_SETTINGS }
  private scene: 'citadel' | 'battle' = 'citadel'
  private ambienceTimer: number | null = null
  private stepIndex = 0

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null
    const AudioCtx = window.AudioContext
    if (!AudioCtx) return null
    if (!this.ctx) {
      this.ctx = new AudioCtx()
      this.masterGain = this.ctx.createGain()
      this.sfxGain = this.ctx.createGain()
      this.ambienceGain = this.ctx.createGain()
      this.sfxGain.connect(this.masterGain)
      this.ambienceGain.connect(this.masterGain)
      this.masterGain.connect(this.ctx.destination)
      this.setupWaterHush()
      this.syncGains()
    }
    return this.ctx
  }

  private setupWaterHush(): void {
    if (!this.ctx || !this.ambienceGain || this.waterGain) return
    const length = this.ctx.sampleRate * 2
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let lastOut = 0
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1
      data[i] = (lastOut + 0.03 * white) / 1.03
      lastOut = data[i]
    }
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true

    const filter = this.ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 520

    const gain = this.ctx.createGain()
    gain.gain.value = 0.08

    source.connect(filter)
    filter.connect(gain)
    gain.connect(this.ambienceGain)
    source.start()

    this.waterFilter = filter
    this.waterGain = gain
  }

  private syncGains(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambienceGain) return
    const now = this.ctx.currentTime
    const vol = this.settings.muted ? 0 : this.settings.masterVolume / 100
    this.masterGain.gain.setTargetAtTime(vol * 0.55, now, 0.04)
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxEnabled ? 1 : 0, now, 0.03)
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambienceEnabled ? 0.5 : 0, now, 0.08)
    if (this.waterFilter && this.waterGain) {
      this.waterFilter.frequency.setTargetAtTime(this.scene === 'citadel' ? 540 : 380, now, 0.15)
      this.waterGain.gain.setTargetAtTime(this.scene === 'citadel' ? 0.09 : 0.06, now, 0.15)
    }
  }

  unlock(): void {
    const ctx = this.ensureContext()
    if (!ctx) return
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    this.startAmbienceLoop()
  }

  applySettings(next: GameSettings): void {
    this.settings = next
    this.syncGains()
  }

  setScene(scene: 'citadel' | 'battle'): void {
    this.scene = scene
    this.syncGains()
  }

  private startAmbienceLoop(): void {
    if (typeof window === 'undefined' || this.ambienceTimer !== null) return
    this.ambienceTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return
      if (this.settings.muted || !this.settings.ambienceEnabled) return

      this.stepIndex += 1
      if (this.scene === 'citadel') {
        if (this.stepIndex % 2 === 0) {
          const note = CITADEL_PENTATONIC_HZ[(this.stepIndex * 3) % CITADEL_PENTATONIC_HZ.length]
          this.playTone(note, 0.9, 'triangle', 0.045, true)
        }
      } else {
        this.playDrum(68, 0.24, 0.08, true)
      }
    }, 1750)
  }

  private canPlaySfx(): boolean {
    if (!this.settings.sfxEnabled || this.settings.muted) return false
    const ctx = this.ensureContext()
    if (!ctx) return false
    if (ctx.state === 'suspended') {
      void ctx.resume()
    }
    return ctx.state === 'running'
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    isAmbience = false,
    delay = 0,
    endFreq?: number,
  ): void {
    const ctx = this.ctx
    const targetNode = isAmbience ? this.ambienceGain : this.sfxGain
    if (!ctx || !targetNode) return
    const start = ctx.currentTime + delay
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, start)
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration)
    }
    gain.gain.setValueAtTime(0.0001, start)
    gain.gain.linearRampToValueAtTime(volume, start + 0.015)
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)
    osc.connect(gain)
    gain.connect(targetNode)
    osc.start(start)
    osc.stop(start + duration + 0.03)
  }

  private playDrum(freq: number, duration: number, volume: number, isAmbience = false): void {
    this.playTone(freq * 1.45, duration, 'sine', volume, isAmbience, 0, freq * 0.65)
  }

  private playNoiseBurst(duration: number, filterHz: number, volume: number): void {
    const ctx = this.ctx
    if (!ctx || !this.sfxGain) return
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration))
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1
    }
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = filterHz
    filter.Q.value = 1.4
    const gain = ctx.createGain()
    const now = ctx.currentTime
    gain.gain.setValueAtTime(volume, now)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(this.sfxGain)
    src.start(now)
  }

  playUiClick(): void {
    if (!this.canPlaySfx()) return
    this.playTone(540, 0.06, 'triangle', 0.11, false, 0, 380)
  }

  playCoin(): void {
    if (!this.canPlaySfx()) return
    this.playTone(1318, 0.16, 'sine', 0.14, false, 0)
    this.playTone(1760, 0.22, 'sine', 0.14, false, 0.06)
  }

  playUpgrade(): void {
    if (!this.canPlaySfx()) return
    this.playDrum(110, 0.25, 0.22)
    this.playTone(392, 0.22, 'triangle', 0.16, false, 0.04)
    this.playTone(523.25, 0.24, 'triangle', 0.16, false, 0.11)
    this.playTone(659.25, 0.34, 'triangle', 0.18, false, 0.18)
  }

  playSeasonShift(): void {
    if (!this.canPlaySfx()) return
    this.playTone(440, 0.28, 'sine', 0.1, false, 0)
    this.playTone(587.33, 0.32, 'sine', 0.1, false, 0.09)
    this.playTone(739.99, 0.38, 'sine', 0.1, false, 0.18)
  }

  playAttack(troopClass: TroopClass): void {
    if (!this.canPlaySfx()) return
    if (troopClass === 'archer') {
      this.playTone(620, 0.12, 'triangle', 0.13, false, 0, 260)
      this.playNoiseBurst(0.11, 2400, 0.12)
    } else if (troopClass === 'strategist') {
      this.playTone(587, 0.22, 'sine', 0.14, false, 0, 880)
    } else if (troopClass === 'cavalry') {
      this.playDrum(92, 0.18, 0.22)
      this.playNoiseBurst(0.1, 1600, 0.15)
    } else {
      this.playNoiseBurst(0.09, 2100, 0.16)
      this.playTone(280, 0.11, 'sawtooth', 0.08, false, 0, 140)
    }
  }

  playCrit(): void {
    if (!this.canPlaySfx()) return
    this.playDrum(84, 0.26, 0.26)
    this.playTone(987, 0.22, 'sawtooth', 0.12, false, 0.02, 420)
  }

  playSkillCutscene(channel: DamageChannel): void {
    if (!this.canPlaySfx()) return
    this.playDrum(72, 0.42, 0.32)
    if (channel === 'strategy') {
      this.playTone(440, 0.35, 'sine', 0.16, false, 0.05, 880)
      this.playTone(659.25, 0.4, 'triangle', 0.14, false, 0.14, 1174)
    } else if (channel === 'tactic') {
      this.playTone(293.66, 0.22, 'sawtooth', 0.12, false, 0.05, 440)
      this.playTone(587.33, 0.35, 'triangle', 0.18, false, 0.15)
    } else {
      this.playTone(329.63, 0.22, 'triangle', 0.16, false, 0.04)
      this.playTone(493.88, 0.28, 'triangle', 0.18, false, 0.12)
      this.playTone(659.25, 0.36, 'triangle', 0.18, false, 0.2)
    }
  }

  playVictory(): void {
    if (!this.canPlaySfx()) return
    const notes = [293.66, 369.99, 440, 587.33]
    notes.forEach((n, idx) => {
      this.playTone(n, 0.36, 'triangle', 0.18, false, idx * 0.11)
    })
  }

  playDefeat(): void {
    if (!this.canPlaySfx()) return
    const notes = [293.66, 261.63, 220, 174.61]
    notes.forEach((n, idx) => {
      this.playTone(n, 0.42, 'sawtooth', 0.09, false, idx * 0.14)
    })
  }
}

export const soundEngine = new ProceduralSoundEngine()
