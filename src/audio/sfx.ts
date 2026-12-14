import type { PowerUpType } from '../game/engine/types';

export type BossAudioCue = 'beam' | 'shockwave' | 'blink' | 'sweep';

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export class SoundFX {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastEventTime = new Map<string, number>();
  private userMuted = false;
  private adMuted = false;
  private portalMuted = false;
  private volume = 0.85;

  constructor(initialMuted = false, initialVolume = 0.85) {
    this.userMuted = initialMuted;
    this.volume = clampVolume(initialVolume);
  }

  get muted(): boolean {
    return this.userMuted;
  }

  get portalMutedState(): boolean {
    return this.portalMuted;
  }

  get sfxVolume(): number {
    return this.volume;
  }

  setUserMuted(muted: boolean): void {
    this.userMuted = muted;
    this.syncGain();
  }

  setAdMuted(muted: boolean): void {
    this.adMuted = muted;
    this.syncGain();
  }

  setPortalMuted(muted: boolean): void {
    this.portalMuted = muted;
    this.syncGain();
  }

  setVolume(volume: number): void {
    this.volume = clampVolume(volume);
    this.syncGain();
  }

  private isAudible(): boolean {
    return !this.userMuted && !this.adMuted && !this.portalMuted && this.volume > 0.001;
  }

  private syncGain(): void {
    if (!this.ctx || !this.sfxGain) return;
    const target = !this.userMuted && !this.adMuted && !this.portalMuted ? this.volume : 0;
    this.sfxGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.015);
  }

  getSharedContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && !this.sfxGain) {
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value =
        !this.userMuted && !this.adMuted && !this.portalMuted ? this.volume : 0;
      this.sfxGain.connect(this.ctx.destination);
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  getSharedNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer || this.noiseBuffer.sampleRate !== ctx.sampleRate) {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.5));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  private ensureCtx(): { ctx: AudioContext; out: AudioNode } | null {
    if (!this.isAudible()) return null;
    const ctx = this.getSharedContext();
    if (!ctx || !this.sfxGain) return null;
    return { ctx, out: this.sfxGain };
  }

  private canTrigger(key: string, minGapSec: number): boolean {
    const audio = this.ensureCtx();
    if (!audio) return false;
    const now = audio.ctx.currentTime;
    const prev = this.lastEventTime.get(key) ?? -Infinity;
    if (now - prev < minGapSec) return false;
    this.lastEventTime.set(key, now);
    return true;
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.14,
    delay = 0,
    filterCutoff?: number
  ): void {
    const audio = this.ensureCtx();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    if (filterCutoff && filterCutoff > 0) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(filterCutoff, now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private playNoise(
    duration: number,
    filterType: BiquadFilterType,
    startFreq: number,
    endFreq: number,
    volume: number,
    delay = 0,
    q = 1.2
  ): void {
    const audio = this.ensureCtx();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.getSharedNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(Math.max(40, startFreq), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.01, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
    src.stop(now + duration + 0.015);
  }

  runStart(): void {
    this.playNoise(0.2, 'bandpass', 480, 2200, 0.08, 0, 1.4);
    this.playTone(329.63, 440, 0.1, 'triangle', 0.11, 0, 2600);
    this.playTone(440, 659.25, 0.12, 'triangle', 0.12, 0.055, 3200);
    this.playTone(659.25, 880, 0.18, 'sine', 0.13, 0.11);
  }

  collect(combo = 1, isGold = false): void {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const base = scale[Math.min(scale.length - 1, Math.max(0, combo - 1))];
    const jitter = 0.98 + Math.random() * 0.04;
    if (isGold) {
      this.playTone(base * jitter, base * 1.5 * jitter, 0.14, 'triangle', 0.14, 0);
      this.playTone(base * 1.5 * jitter, base * 2 * jitter, 0.16, 'sine', 0.13, 0.05);
      this.playTone(base * 2 * jitter, base * 2.5 * jitter, 0.18, 'sine', 0.09, 0.1);
    } else {
      this.playTone(base * jitter, base * 1.5 * jitter, 0.11, 'triangle', 0.13, 0);
      if (combo >= 4) {
        this.playTone(base * 1.5 * jitter, base * 2 * jitter, 0.1, 'sine', 0.06, 0.035);
      }
    }
  }

  graze(): void {
    if (!this.canTrigger('graze', 0.045)) return;
    const jitter = 0.95 + Math.random() * 0.1;
    this.playTone(1180 * jitter, 1780 * jitter, 0.065, 'sine', 0.06);
    this.playNoise(0.045, 'highpass', 3200, 5600, 0.035, 0, 1.8);
  }

  dash(): void {
    this.playNoise(0.15, 'bandpass', 1800, 420, 0.11, 0, 1.1);
    this.playTone(360, 130, 0.13, 'triangle', 0.12);
    this.playTone(640, 980, 0.085, 'sine', 0.06, 0.015);
  }

  pulsePush(): void {
    if (!this.canTrigger('pulsePush', 0.08)) return;
    this.playTone(220, 95, 0.14, 'sawtooth', 0.11, 0, 1400);
    this.playTone(540, 1080, 0.11, 'triangle', 0.09, 0.01);
    this.playNoise(0.12, 'bandpass', 2400, 750, 0.08, 0, 1.6);
  }

  telegraph(): void {
    if (!this.canTrigger('telegraph', 0.12)) return;
    this.playTone(320, 760, 0.22, 'triangle', 0.065, 0, 2200);
  }

  enemyBurst(): void {
    if (!this.canTrigger('enemyBurst', 0.09)) return;
    this.playTone(460, 180, 0.12, 'sawtooth', 0.075, 0, 1800);
    this.playNoise(0.1, 'bandpass', 2200, 900, 0.065, 0, 1.5);
  }

  bossCue(kind: BossAudioCue): void {
    if (!this.canTrigger(`boss_${kind}`, 0.14)) return;
    if (kind === 'beam') {
      this.playTone(165, 290, 0.26, 'sawtooth', 0.09, 0, 1600);
      this.playNoise(0.24, 'bandpass', 1100, 2600, 0.075, 0, 2.0);
    } else if (kind === 'shockwave') {
      this.playTone(155, 54, 0.3, 'triangle', 0.13);
      this.playNoise(0.22, 'lowpass', 900, 220, 0.09, 0, 1.0);
    } else if (kind === 'blink') {
      this.playTone(740, 320, 0.16, 'sine', 0.08, 0);
      this.playTone(320, 960, 0.14, 'triangle', 0.07, 0.08);
    } else {
      this.playTone(480, 720, 0.18, 'triangle', 0.075, 0);
      this.playTone(640, 920, 0.18, 'sine', 0.06, 0.09);
    }
  }

  hit(): void {
    this.playNoise(0.32, 'lowpass', 1800, 160, 0.2, 0, 0.9);
    this.playTone(175, 40, 0.36, 'sawtooth', 0.16, 0, 1200);
    this.playTone(98, 28, 0.42, 'triangle', 0.15, 0.015);
  }

  gameOver(): void {
    this.playTone(392.0, 369.99, 0.18, 'triangle', 0.11, 0, 1800);
    this.playTone(349.23, 329.63, 0.2, 'triangle', 0.11, 0.14, 1500);
    this.playTone(261.63, 196.0, 0.36, 'sine', 0.12, 0.28);
  }

  revive(): void {
    this.playNoise(0.18, 'bandpass', 600, 2800, 0.06, 0, 1.4);
    this.playTone(440, 554.37, 0.12, 'triangle', 0.13, 0);
    this.playTone(554.37, 659.25, 0.14, 'triangle', 0.13, 0.075);
    this.playTone(659.25, 880, 0.2, 'sine', 0.14, 0.15);
    this.playTone(880, 1108.73, 0.24, 'sine', 0.09, 0.22);
  }

  powerUp(type: PowerUpType): void {
    if (type === 'shield') {
      this.playTone(392, 587.33, 0.13, 'triangle', 0.13, 0);
      this.playTone(587.33, 783.99, 0.2, 'sine', 0.13, 0.07);
      this.playTone(783.99, 1046.5, 0.18, 'sine', 0.08, 0.13);
    } else if (type === 'slowmo') {
      this.playTone(680, 190, 0.28, 'sine', 0.14, 0);
      this.playTone(340, 130, 0.26, 'triangle', 0.1, 0.05);
      this.playNoise(0.2, 'bandpass', 1800, 320, 0.06, 0, 2.2);
    } else if (type === 'magnet') {
      this.playTone(330, 660, 0.15, 'sine', 0.12, 0);
      this.playTone(495, 740, 0.16, 'triangle', 0.1, 0.06);
      this.playTone(660, 990, 0.16, 'sine', 0.08, 0.11);
    } else if (type === 'nova') {
      this.playNoise(0.36, 'bandpass', 2800, 180, 0.18, 0, 1.0);
      this.playTone(150, 42, 0.36, 'sawtooth', 0.15, 0, 1100);
      this.playTone(784, 1568, 0.24, 'sine', 0.12, 0.03);
      this.playTone(1046.5, 1975, 0.24, 'triangle', 0.08, 0.08);
    } else {
      this.playTone(523.25, 659.25, 0.09, 'triangle', 0.12, 0);
      this.playTone(659.25, 783.99, 0.1, 'triangle', 0.12, 0.055);
      this.playTone(783.99, 1046.5, 0.18, 'sine', 0.13, 0.11);
      this.playTone(1046.5, 1318.5, 0.18, 'sine', 0.08, 0.16);
    }
  }

  zoneTick(charge: number): void {
    if (!this.canTrigger('zoneTick', 0.16)) return;
    const freq = 420 + Math.max(0, Math.min(1, charge)) * 460;
    this.playTone(freq, freq * 1.12, 0.08, 'sine', 0.065);
  }

  zoneComplete(): void {
    this.playTone(523.25, 659.25, 0.12, 'triangle', 0.13, 0);
    this.playTone(659.25, 783.99, 0.14, 'triangle', 0.13, 0.065);
    this.playTone(783.99, 987.77, 0.18, 'sine', 0.13, 0.13);
    this.playTone(987.77, 1318.5, 0.24, 'sine', 0.1, 0.19);
  }

  waveUp(wave: number): void {
    if (!this.canTrigger('waveUp', 0.25)) return;
    const isMilestone = wave > 1 && wave % 6 === 0;
    this.playTone(440, 554.37, 0.1, 'triangle', 0.09, 0);
    this.playTone(554.37, 659.25, 0.14, 'sine', 0.1, 0.06);
    if (isMilestone) {
      this.playTone(659.25, 880, 0.2, 'sine', 0.1, 0.12);
    }
  }

  newBest(): void {
    if (!this.canTrigger('newBest', 1.0)) return;
    this.playTone(587.33, 587.33, 0.09, 'triangle', 0.11, 0);
    this.playTone(739.99, 739.99, 0.09, 'triangle', 0.11, 0.07);
    this.playTone(880, 1174.66, 0.22, 'sine', 0.12, 0.14);
  }

  shieldShatter(): void {
    this.playNoise(0.22, 'highpass', 1800, 4800, 0.12, 0, 1.4);
    this.playTone(680, 260, 0.15, 'triangle', 0.14, 0);
    this.playTone(1040, 1480, 0.11, 'sine', 0.1, 0.025);
    this.playTone(140, 55, 0.18, 'triangle', 0.12, 0);
  }

  bossSpawn(): void {
    this.playNoise(0.42, 'lowpass', 720, 140, 0.14, 0, 1.0);
    this.playTone(110, 73.42, 0.44, 'sawtooth', 0.13, 0, 950);
    this.playTone(164.81, 123.47, 0.46, 'triangle', 0.12, 0.08);
    this.playTone(293.66, 440, 0.34, 'sine', 0.09, 0.22);
  }

  bossCleared(): void {
    this.playNoise(0.24, 'bandpass', 900, 3200, 0.08, 0, 1.2);
    this.playTone(523.25, 659.25, 0.13, 'triangle', 0.14, 0);
    this.playTone(659.25, 783.99, 0.13, 'triangle', 0.14, 0.08);
    this.playTone(783.99, 1046.5, 0.18, 'triangle', 0.14, 0.16);
    this.playTone(1046.5, 1318.5, 0.28, 'sine', 0.15, 0.25);
  }

  purchase(): void {
    this.playTone(587.33, 880, 0.09, 'triangle', 0.11, 0);
    this.playTone(880, 1174.66, 0.14, 'sine', 0.12, 0.055);
  }

  refund(): void {
    this.playTone(880, 659.25, 0.1, 'triangle', 0.1, 0);
    this.playTone(659.25, 523.25, 0.14, 'sine', 0.1, 0.06);
  }

  equip(): void {
    this.playTone(440, 660, 0.07, 'triangle', 0.095, 0);
    this.playTone(880, 880, 0.075, 'sine', 0.07, 0.035);
  }

  uiOpen(): void {
    this.playTone(420, 620, 0.065, 'sine', 0.065);
  }

  uiClose(): void {
    this.playTone(580, 380, 0.06, 'sine', 0.06);
  }

  uiDeny(): void {
    if (!this.canTrigger('uiDeny', 0.12)) return;
    this.playTone(210, 155, 0.09, 'triangle', 0.08, 0);
    this.playTone(170, 125, 0.1, 'triangle', 0.07, 0.06);
  }

  uiClick(): void {
    this.playTone(520, 680, 0.055, 'sine', 0.06);
  }
}
