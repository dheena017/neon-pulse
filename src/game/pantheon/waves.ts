import {
  ActiveOverlordLookup,
  BOSS_FIGHT_DURATION,
  BOSS_WAVE_INTERVAL,
  getOverlordForWave,
} from './overlords';

export interface ChapterVisualTheme {
  chapter: number; // 1..20
  name: string;
  bgTintRgba: string;
  gridRgba: string;
  frameRgba: string;
  accentHex: string;
}

export type WavePatternId =
  | 'lane_sweep'
  | 'pincer_pursuit'
  | 'rail_crossfire'
  | 'prism_diamond'
  | 'gravity_cyclone'
  | 'quantum_ambush'
  | 'overlord_duel';

export interface WavePatternInfo {
  id: WavePatternId;
  name: string;
  shortTag: string;
  accentHex: string;
  description: string;
}

export interface WaveScheduleInfo {
  wave: number;
  isBoss: boolean;
  duration: number;
  pattern: WavePatternInfo;
  unlockEvent: string;
  activeEnemiesLabel: string;
  overlord?: ActiveOverlordLookup;
}

const WAVE_PATTERNS: Record<WavePatternId, WavePatternInfo> = {
  lane_sweep: {
    id: 'lane_sweep',
    name: 'Straight Lane Sweep',
    shortTag: 'LANE SWEEP',
    accentHex: '#f43f5e',
    description: 'Alternating horizontal and vertical shuriken lanes with clean dodge corridors.',
  },
  pincer_pursuit: {
    id: 'pincer_pursuit',
    name: 'Twin Seeker Pincer',
    shortTag: 'SEEKER PINCER',
    accentHex: '#f59e0b',
    description: 'Flanking Void Seekers steer on opposing arcs alongside Golden Orb drops.',
  },
  rail_crossfire: {
    id: 'rail_crossfire',
    name: 'Rail Crossfire Grid',
    shortTag: 'RAIL CROSSFIRE',
    accentHex: '#c084fc',
    description: 'Edge-pinned Rail Lancers intersect perpendicular sniper lines across the arena.',
  },
  prism_diamond: {
    id: 'prism_diamond',
    name: 'Prism Diamond Burst',
    shortTag: 'PRISM BURST',
    accentHex: '#34d399',
    description: 'Pulse Splitters anchor opposing mid-arena corners before detonating 4-way shards.',
  },
  gravity_cyclone: {
    id: 'gravity_cyclone',
    name: 'Gravity Cyclone',
    shortTag: 'GRAVITY CYCLONE',
    accentHex: '#e879f9',
    description: 'Mirrored CW/CCW Vortex Orbiters curve across center while escorts flank.',
  },
  quantum_ambush: {
    id: 'quantum_ambush',
    name: 'Quantum Crossfire Ambush',
    shortTag: 'QUANTUM AMBUSH',
    accentHex: '#22d3ee',
    description: 'Phase Stalkers blink ahead of your path while Splitters and Lancers seal exits.',
  },
  overlord_duel: {
    id: 'overlord_duel',
    name: 'Overlord Duel',
    shortTag: '60s OVERLORD',
    accentHex: '#fb7185',
    description: 'Pure 60s boss encounter with zero regular enemy interference.',
  },
};

const CHAPTER_PALETTES: readonly Omit<ChapterVisualTheme, 'chapter'>[] = [
  { name: 'Prism Sector', bgTintRgba: 'rgba(192, 38, 211, 0.04)', gridRgba: 'rgba(232, 121, 249, 0.055)', frameRgba: 'rgba(232, 121, 249, 0.28)', accentHex: '#e879f9' },
  { name: 'Tempest Relay', bgTintRgba: 'rgba(45, 212, 191, 0.035)', gridRgba: 'rgba(94, 234, 212, 0.055)', frameRgba: 'rgba(45, 212, 191, 0.26)', accentHex: '#2dd4bf' },
  { name: 'Glacial Vault', bgTintRgba: 'rgba(168, 85, 247, 0.035)', gridRgba: 'rgba(240, 171, 252, 0.05)', frameRgba: 'rgba(192, 132, 252, 0.25)', accentHex: '#c084fc' },
  { name: 'Gravity Well', bgTintRgba: 'rgba(168, 85, 247, 0.04)', gridRgba: 'rgba(192, 132, 252, 0.055)', frameRgba: 'rgba(168, 85, 247, 0.26)', accentHex: '#a855f7' },
  { name: 'Solar Furnace', bgTintRgba: 'rgba(249, 115, 22, 0.035)', gridRgba: 'rgba(251, 146, 60, 0.05)', frameRgba: 'rgba(249, 115, 22, 0.26)', accentHex: '#f97316' },
  { name: 'Chrono Spire', bgTintRgba: 'rgba(16, 185, 129, 0.035)', gridRgba: 'rgba(52, 211, 153, 0.05)', frameRgba: 'rgba(16, 185, 129, 0.25)', accentHex: '#10b981' },
  { name: 'Mirage Rift', bgTintRgba: 'rgba(139, 92, 246, 0.04)', gridRgba: 'rgba(167, 139, 250, 0.055)', frameRgba: 'rgba(139, 92, 246, 0.26)', accentHex: '#8b5cf6' },
  { name: 'Synth Bastion', bgTintRgba: 'rgba(217, 70, 239, 0.04)', gridRgba: 'rgba(240, 171, 252, 0.055)', frameRgba: 'rgba(217, 70, 239, 0.28)', accentHex: '#d946ef' },
  { name: 'Bio-Spire', bgTintRgba: 'rgba(34, 197, 94, 0.035)', gridRgba: 'rgba(134, 239, 172, 0.05)', frameRgba: 'rgba(34, 197, 94, 0.25)', accentHex: '#22c55e' },
  { name: 'Hypernova Core', bgTintRgba: 'rgba(251, 191, 36, 0.035)', gridRgba: 'rgba(253, 224, 71, 0.05)', frameRgba: 'rgba(251, 191, 36, 0.26)', accentHex: '#fbbf24' },
  { name: 'Cyclone Halo', bgTintRgba: 'rgba(232, 121, 249, 0.04)', gridRgba: 'rgba(240, 171, 252, 0.055)', frameRgba: 'rgba(232, 121, 249, 0.26)', accentHex: '#e879f9' },
  { name: 'Crossfire Matrix', bgTintRgba: 'rgba(168, 85, 247, 0.045)', gridRgba: 'rgba(192, 132, 252, 0.065)', frameRgba: 'rgba(168, 85, 247, 0.3)', accentHex: '#a855f7' },
  { name: 'Prism Sanctum', bgTintRgba: 'rgba(251, 113, 133, 0.035)', gridRgba: 'rgba(103, 232, 249, 0.05)', frameRgba: 'rgba(251, 113, 133, 0.26)', accentHex: '#fb7185' },
  { name: 'Abyssal Trench', bgTintRgba: 'rgba(99, 102, 241, 0.045)', gridRgba: 'rgba(244, 63, 94, 0.05)', frameRgba: 'rgba(99, 102, 241, 0.28)', accentHex: '#6366f1' },
  { name: 'Storm Bastion', bgTintRgba: 'rgba(148, 163, 184, 0.035)', gridRgba: 'rgba(125, 211, 252, 0.055)', frameRgba: 'rgba(125, 211, 252, 0.26)', accentHex: '#7dd3fc' },
  { name: 'Hydra Lattice', bgTintRgba: 'rgba(192, 132, 252, 0.04)', gridRgba: 'rgba(224, 231, 255, 0.05)', frameRgba: 'rgba(192, 132, 252, 0.26)', accentHex: '#c084fc' },
  { name: 'Basalt Caldera', bgTintRgba: 'rgba(239, 68, 68, 0.04)', gridRgba: 'rgba(245, 158, 11, 0.055)', frameRgba: 'rgba(239, 68, 68, 0.28)', accentHex: '#ef4444' },
  { name: 'Astrolabe Ring', bgTintRgba: 'rgba(20, 184, 166, 0.035)', gridRgba: 'rgba(253, 230, 138, 0.05)', frameRgba: 'rgba(20, 184, 166, 0.26)', accentHex: '#14b8a6' },
  { name: 'Null Eclipse', bgTintRgba: 'rgba(168, 85, 247, 0.045)', gridRgba: 'rgba(248, 250, 252, 0.05)', frameRgba: 'rgba(168, 85, 247, 0.3)', accentHex: '#a855f7' },
  { name: 'Omega Horizon', bgTintRgba: 'rgba(244, 63, 94, 0.045)', gridRgba: 'rgba(248, 250, 252, 0.06)', frameRgba: 'rgba(244, 63, 94, 0.34)', accentHex: '#f43f5e' },
];

export function isPantheonBossWave(wave: number): boolean {
  return wave >= BOSS_WAVE_INTERVAL && wave % BOSS_WAVE_INTERVAL === 0;
}

export function getNormalWaveDuration(wave: number): number {
  const safeWave = Math.max(1, Math.floor(wave));
  const normalIndex = safeWave - 1 - Math.floor((safeWave - 1) / BOSS_WAVE_INTERVAL);
  const milestoneSurges = Math.floor(safeWave / 12);
  return 15 + normalIndex * 3 + milestoneSurges * 6;
}

export function getWaveDuration(wave: number): number {
  return isPantheonBossWave(wave) ? BOSS_FIGHT_DURATION : getNormalWaveDuration(wave);
}

export function getElapsedAtWaveStart(wave: number): number {
  let total = 0;
  for (let w = 1; w < wave; w++) {
    total += getWaveDuration(w);
  }
  return total;
}

export function getChapterVisualTheme(wave: number): ChapterVisualTheme {
  const chapterIndex = Math.floor((Math.max(1, Math.floor(wave)) - 1) / BOSS_WAVE_INTERVAL);
  const palette = CHAPTER_PALETTES[chapterIndex % CHAPTER_PALETTES.length];
  return {
    chapter: chapterIndex + 1,
    ...palette,
  };
}

export function getWavePattern(wave: number): WavePatternInfo {
  const safeWave = Math.max(1, Math.floor(wave));
  if (isPantheonBossWave(safeWave)) return WAVE_PATTERNS.overlord_duel;
  if (safeWave === 1) return WAVE_PATTERNS.lane_sweep;
  if (safeWave === 2) return WAVE_PATTERNS.pincer_pursuit;
  if (safeWave === 3 || safeWave === 4) return WAVE_PATTERNS.rail_crossfire;
  if (safeWave === 6 || safeWave === 7) return WAVE_PATTERNS.prism_diamond;
  if (safeWave === 8) return WAVE_PATTERNS.rail_crossfire;
  if (safeWave === 9 || safeWave === 11) return WAVE_PATTERNS.gravity_cyclone;
  if (safeWave === 12 || safeWave % 12 === 0) return WAVE_PATTERNS.quantum_ambush;

  // Waves 13+: structured tactical cycle across all unlocked formations
  const cyclePool: WavePatternId[] = [
    'quantum_ambush',
    'gravity_cyclone',
    'prism_diamond',
    'rail_crossfire',
  ];
  const normalSlot = safeWave % 5; // 1,2,3,4
  const phaseShift = Math.floor(safeWave / 5) % cyclePool.length;
  return WAVE_PATTERNS[cyclePool[(normalSlot - 1 + phaseShift) % cyclePool.length]];
}

export function getWaveScheduleInfo(wave: number): WaveScheduleInfo {
  const safeWave = Math.max(1, Math.floor(wave));
  const isBoss = isPantheonBossWave(safeWave);
  const duration = getWaveDuration(safeWave);
  const pattern = getWavePattern(safeWave);

  if (isBoss) {
    const overlord = getOverlordForWave(safeWave);
    const cycleSuffix = overlord.isOverdrive ? ` · Cycle ${toRoman(overlord.cycle)}` : '';
    return {
      wave: safeWave,
      isBoss: true,
      duration,
      pattern,
      unlockEvent: `Overlord ${String(overlord.def.id).padStart(2, '0')} — ${overlord.def.name}${cycleSuffix} (${overlord.def.powerName})`,
      activeEnemiesLabel: 'Overlord Only (No Regular Enemies)',
      overlord,
    };
  }

  let unlockEvent = pattern.description;
  if (safeWave === 1) unlockEvent = 'Opening wave · Rift Drifter straight-lane sweeps';
  else if (safeWave === 2) unlockEvent = 'Void Seeker & Golden Orbs unlock · Twin Seeker Pincer';
  else if (safeWave === 3) unlockEvent = 'Rail Lancer unlocks · Perpendicular Sniper Crossfire';
  else if (safeWave === 4) unlockEvent = 'Pre-Boss Vanguard · Crossfire & Seeker pressure';
  else if (safeWave === 6) unlockEvent = 'Pulse Splitter unlocks (1×6) · Prism Diamond Bursts';
  else if (safeWave === 9) unlockEvent = 'Vortex Orbiter unlocks · Mirrored Gravity Cyclones';
  else if (safeWave === 12) unlockEvent = 'Phase Stalker unlocks + 2×6 Time Surge (+6s) · Quantum Ambush';
  else if (safeWave % 12 === 0) unlockEvent = `${Math.floor(safeWave / 12) * 2}×6 Time Surge (+6s duration) · ${pattern.name}`;
  else if (safeWave % 6 === 0) unlockEvent = `${Math.floor(safeWave / 6)}×6 Cadence · ${pattern.name}`;
  else if (safeWave % 5 === 4) unlockEvent = `Pre-Boss Vanguard Surge · ${pattern.name}`;

  const activeNames: string[] = ['Rift Drifter'];
  if (safeWave >= 2) activeNames.push('Void Seeker');
  if (safeWave >= 3) activeNames.push('Rail Lancer');
  if (safeWave >= 6) activeNames.push('Pulse Splitter');
  if (safeWave >= 9) activeNames.push('Vortex Orbiter');
  if (safeWave >= 12) activeNames.push('Phase Stalker');

  return {
    wave: safeWave,
    isBoss: false,
    duration,
    pattern,
    unlockEvent,
    activeEnemiesLabel:
      activeNames.length === 6 ? 'All 6 Named Enemies Active' : activeNames.join(', '),
  };
}

export function toRoman(n: number): string {
  const map: Array<[number, string]> = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = Math.max(1, Math.floor(n));
  let out = '';
  for (const [val, sym] of map) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}
