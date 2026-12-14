import { SoundFX, clampVolume } from './sfx';

export type MusicIntensity = 'ambient' | 'active' | 'boss' | 'paused';

interface ProgressionBar {
  bass: number;
  chord: readonly [number, number, number, number];
  lead: readonly number[];
}

// 8-bar synthwave harmonic cycle (Am -> F -> C -> G -> Am -> F -> Dm -> E)
const PROGRESSION: readonly ProgressionBar[] = [
  { bass: 110.0, chord: [220.0, 261.63, 329.63, 440.0], lead: [440.0, 523.25, 659.25, 523.25] },
  { bass: 87.31, chord: [174.61, 220.0, 261.63, 349.23], lead: [349.23, 440.0, 523.25, 440.0] },
  { bass: 130.81, chord: [261.63, 329.63, 392.0, 523.25], lead: [523.25, 659.25, 783.99, 659.25] },
  { bass: 98.0, chord: [196.0, 246.94, 293.66, 392.0], lead: [392.0, 493.88, 587.33, 493.88] },
  { bass: 110.0, chord: [220.0, 261.63, 329.63, 440.0], lead: [440.0, 523.25, 659.25, 783.99] },
  { bass: 87.31, chord: [174.61, 220.0, 261.63, 349.23], lead: [349.23, 523.25, 659.25, 523.25] },
  { bass: 73.42, chord: [220.0, 293.66, 349.23, 440.0], lead: [440.0, 587.33, 698.46, 587.33] },
  { bass: 82.41, chord: [164.81, 207.65, 246.94, 329.63], lead: [329.63, 415.3, 493.88, 659.25] },
];

const STEPS_PER_BAR = 16;
const TOTAL_STEPS = PROGRESSION.length * STEPS_PER_BAR;
const LOOKAHEAD_INTERVAL_MS = 25;
const SCHEDULE_AHEAD_SEC = 0.12;

export class SynthMusicEngine {
  private sfx: SoundFX;
  private musicGain: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private userMuted = false;
  private adMuted = false;
  private portalMuted = false;
  private volume = 0.6;
  private intensity: MusicIntensity = 'ambient';
  private timerId: number | null = null;
  private nextNoteTime = 0;
  private step = 0;

  constructor(sfx: SoundFX, initialMuted = false, initialVolume = 0.6) {
    this.sfx = sfx;
    this.userMuted = initialMuted;
    this.volume = clampVolume(initialVolume);
  }

  get muted(): boolean {
    return this.userMuted;
  }

  get musicVolume(): number {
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

  setIntensity(intensity: MusicIntensity): void {
    this.intensity = intensity;
    this.syncGain();
    this.syncFilterCutoff();
  }

  private getBpm(): number {
    if (this.intensity === 'boss') return 138;
    if (this.intensity === 'active') return 124;
    return 108;
  }

  private getStepDuration(): number {
    return 60 / this.getBpm() / 4;
  }

  private getFilterCutoff(): number {
    if (this.intensity === 'paused') return 540;
    if (this.intensity === 'ambient') return 1350;
    if (this.intensity === 'boss') return 3600;
    return 2700;
  }

  private effectiveGain(): number {
    if (this.userMuted || this.adMuted || this.portalMuted || this.volume <= 0.001) return 0;
    const modeScale =
      this.intensity === 'paused'
        ? 0.34
        : this.intensity === 'ambient'
          ? 0.56
          : this.intensity === 'boss'
            ? 1.0
            : 0.85;
    return this.volume * modeScale * 0.26;
  }

  private ensureNodes(): { ctx: AudioContext; bus: AudioNode } | null {
    const ctx = this.sfx.getSharedContext();
    if (!ctx) return null;

    if (!this.musicGain || !this.filter) {
      this.musicGain = ctx.createGain();
      this.filter = ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = this.getFilterCutoff();
      this.filter.Q.value = 1.1;

      this.musicGain.gain.value = this.effectiveGain();
      this.filter.connect(this.musicGain);
      this.musicGain.connect(ctx.destination);
    }

    return { ctx, bus: this.filter };
  }

  private syncGain(): void {
    const ctx = this.sfx.getSharedContext();
    if (!ctx || !this.musicGain) return;
    this.musicGain.gain.setTargetAtTime(this.effectiveGain(), ctx.currentTime, 0.05);
  }

  private syncFilterCutoff(): void {
    const ctx = this.sfx.getSharedContext();
    if (!ctx || !this.filter) return;
    this.filter.frequency.setTargetAtTime(this.getFilterCutoff(), ctx.currentTime, 0.14);
  }

  unlockAndStart(): void {
    if (typeof window === 'undefined') return;
    const nodes = this.ensureNodes();
    this.syncGain();
    this.syncFilterCutoff();
    if (this.timerId !== null) return;

    if (nodes) {
      this.nextNoteTime = nodes.ctx.currentTime + 0.03;
    }
    this.schedulerTick();
    this.timerId = window.setInterval(() => {
      this.schedulerTick();
    }, LOOKAHEAD_INTERVAL_MS);
  }

  stop(): void {
    if (this.timerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private schedulerTick(): void {
    if (this.effectiveGain() <= 0.0005) {
      const ctx = this.sfx.getSharedContext();
      if (ctx) this.nextNoteTime = ctx.currentTime + 0.04;
      return;
    }
    const nodes = this.ensureNodes();
    if (!nodes) return;
    const { ctx, bus } = nodes;
    if (ctx.state !== 'running') {
      this.nextNoteTime = ctx.currentTime + 0.04;
      return;
    }

    if (this.nextNoteTime < ctx.currentTime - 0.15) {
      this.nextNoteTime = ctx.currentTime + 0.03;
    }

    const stepDur = this.getStepDuration();
    while (this.nextNoteTime < ctx.currentTime + SCHEDULE_AHEAD_SEC) {
      this.scheduleStep(ctx, bus, this.step, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.step = (this.step + 1) % TOTAL_STEPS;
    }
  }

  private playVoice(
    ctx: AudioContext,
    bus: AudioNode,
    time: number,
    duration: number,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    peakGain: number,
    attack = 0.012
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, startFreq), time);
    if (Math.abs(endFreq - startFreq) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), time + duration);
    }
    gain.gain.setValueAtTime(0.0008, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + Math.min(attack, duration * 0.35));
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  private playNoiseHit(
    ctx: AudioContext,
    bus: AudioNode,
    time: number,
    duration: number,
    filterType: BiquadFilterType,
    freq: number,
    peakGain: number
  ): void {
    const src = ctx.createBufferSource();
    src.buffer = this.sfx.getSharedNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(freq, time);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0008, time);
    gain.gain.linearRampToValueAtTime(peakGain, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0008, time + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    src.start(time);
    src.stop(time + duration + 0.015);
  }

  private scheduleStep(
    ctx: AudioContext,
    bus: AudioNode,
    stepIdx: number,
    time: number,
    stepDur: number
  ): void {
    const barIdx = Math.floor(stepIdx / STEPS_PER_BAR) % PROGRESSION.length;
    const sub = stepIdx % STEPS_PER_BAR;
    const bar = PROGRESSION[barIdx];
    const isBoss = this.intensity === 'boss';
    const isActive = this.intensity === 'active';
    const isEnergetic = isActive || isBoss;

    // 1. Kick drum (4-on-the-floor in active/boss, gentle pulse in ambient)
    if (isEnergetic && (sub % 4 === 0 || (isBoss && barIdx % 2 === 1 && sub === 14))) {
      const kickAmp = sub % 4 === 0 ? (isBoss ? 0.52 : 0.44) : 0.3;
      this.playVoice(ctx, bus, time, 0.16, 'sine', 135, 42, kickAmp, 0.004);
    } else if (!isEnergetic && sub === 0) {
      this.playVoice(ctx, bus, time, 0.18, 'sine', 96, 46, 0.2, 0.008);
    }

    // 2. Snare / Synth Clap on beats 2 and 4
    if (isEnergetic && (sub === 4 || sub === 12)) {
      this.playVoice(ctx, bus, time, 0.11, 'triangle', 195, 95, isBoss ? 0.22 : 0.18, 0.004);
      this.playNoiseHit(ctx, bus, time, 0.14, 'bandpass', 1750, isBoss ? 0.22 : 0.17);
    }

    // 3. Hi-Hats
    if (isBoss && sub % 2 === 0) {
      const open = sub % 4 === 2;
      this.playNoiseHit(ctx, bus, time, open ? 0.095 : 0.04, 'highpass', 5800, open ? 0.11 : 0.065);
    } else if (isActive && sub % 4 === 2) {
      this.playNoiseHit(ctx, bus, time, 0.06, 'highpass', 6200, 0.085);
    }

    // 4. Driving Bassline
    if (isBoss) {
      const octaveBoost = sub % 4 === 2 || sub % 4 === 3 ? 2 : 1;
      this.playVoice(ctx, bus, time, stepDur * 0.9, 'sawtooth', bar.bass * octaveBoost, bar.bass * octaveBoost, 0.22, 0.006);
    } else if (isActive && sub % 2 === 0) {
      const octaveBoost = sub % 4 === 2 ? 2 : 1;
      this.playVoice(ctx, bus, time, stepDur * 1.75, 'sawtooth', bar.bass * octaveBoost, bar.bass * octaveBoost, 0.2, 0.008);
    } else if (!isEnergetic && (sub === 0 || sub === 8)) {
      this.playVoice(ctx, bus, time, stepDur * 3.8, 'triangle', bar.bass, bar.bass, 0.18, 0.02);
    }

    // 5. Lush Bar Pad (root + fifth/third chord shimmer on bar start)
    if (sub === 0) {
      const barDur = stepDur * STEPS_PER_BAR * 0.92;
      const padAmp = isEnergetic ? 0.075 : 0.095;
      this.playVoice(ctx, bus, time, barDur, 'sine', bar.chord[0], bar.chord[0], padAmp, 0.18);
      this.playVoice(ctx, bus, time, barDur, 'triangle', bar.chord[2], bar.chord[2], padAmp * 0.72, 0.22);
    }

    // 6. Arpeggio & Lead Phrase
    if (isBoss) {
      const arpNote = bar.chord[sub % bar.chord.length];
      this.playVoice(ctx, bus, time, stepDur * 0.85, 'triangle', arpNote * (sub >= 8 ? 2 : 1), arpNote * (sub >= 8 ? 2 : 1), 0.11, 0.006);
      if (sub === 0 || sub === 6 || sub === 10) {
        const leadIdx = sub === 0 ? 0 : sub === 6 ? 1 : 2;
        const leadFreq = bar.lead[leadIdx] * 2;
        this.playVoice(ctx, bus, time, stepDur * 2.5, 'sawtooth', leadFreq, leadFreq, 0.095, 0.015);
      }
    } else if (isActive) {
      if (sub % 2 === 0) {
        const arpStep = (sub / 2) % bar.chord.length;
        const arpFreq = bar.chord[arpStep];
        this.playVoice(ctx, bus, time, stepDur * 1.5, 'triangle', arpFreq, arpFreq, 0.1, 0.008);
      }
      if (barIdx % 2 === 1 && (sub === 0 || sub === 4 || sub === 10)) {
        const leadNote = bar.lead[sub === 0 ? 0 : sub === 4 ? 1 : 3];
        this.playVoice(ctx, bus, time, stepDur * 3.2, 'sine', leadNote, leadNote, 0.095, 0.02);
      }
    } else if (this.intensity === 'ambient' && sub % 4 === 0) {
      const arpFreq = bar.chord[(sub / 4) % bar.chord.length];
      this.playVoice(ctx, bus, time, stepDur * 2.8, 'sine', arpFreq, arpFreq, 0.085, 0.02);
    }
  }
}
