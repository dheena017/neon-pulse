export type NamedEnemyKind =
  | 'drifter'
  | 'seeker'
  | 'lancer'
  | 'splitter'
  | 'vortex'
  | 'stalker';

export interface EnemyCatalogEntry {
  kind: NamedEnemyKind;
  name: string;
  unlockWave: number;
  accentHex: string;
  secondaryHex: string;
  shapeSummary: string;
  spawnDescription: string;
  behaviorSummary: string;
  counterplayTip: string;
}

export const ENEMY_CATALOG: readonly EnemyCatalogEntry[] = [
  {
    kind: 'drifter',
    name: 'Rift Drifter',
    unlockWave: 1,
    accentHex: '#f43f5e',
    secondaryHex: '#fda4af',
    shapeSummary: 'Spinning 4-blade crimson shuriken',
    spawnDescription: 'Active from Wave 1 across arena edges',
    behaviorSummary: 'Glides across fixed intercept lanes on steady trajectories.',
    counterplayTip: 'Weave close around the spinning blades for Graze points.',
  },
  {
    kind: 'seeker',
    name: 'Void Seeker',
    unlockWave: 2,
    accentHex: '#f59e0b',
    secondaryHex: '#fed7aa',
    shapeSummary: 'Glowing amber tracking chevron',
    spawnDescription: 'Unlocks Wave 2 alongside Golden Orbs',
    behaviorSummary: 'Steers smoothly toward your starfighter during a short lock window, then commits.',
    counterplayTip: 'Cut laterally once its lock-on ring disappears to slip past.',
  },
  {
    kind: 'lancer',
    name: 'Rail Lancer',
    unlockWave: 3,
    accentHex: '#c084fc',
    secondaryHex: '#fbcfe8',
    shapeSummary: 'Violet-rose sniper dart',
    spawnDescription: 'Unlocks Wave 3 pinned on arena perimeters',
    behaviorSummary: 'Locks onto an arena edge, projects a dashed laser sightline, then rockets across.',
    counterplayTip: 'Sidestep perpendicular to the laser sightline before ignition.',
  },
  {
    kind: 'splitter',
    name: 'Pulse Splitter',
    unlockWave: 6,
    accentHex: '#34d399',
    secondaryHex: '#fb7185',
    shapeSummary: 'Emerald-rose pulsing octahedron',
    spawnDescription: 'Unlocks Wave 6 (1x6 milestone)',
    behaviorSummary: 'Drifts into mid-arena, charges a crisp radial ring, then bursts into 4 diagonal shards.',
    counterplayTip: 'Pulse Push it early or align along cardinal gaps before detonation.',
  },
  {
    kind: 'vortex',
    name: 'Vortex Orbiter',
    unlockWave: 9,
    accentHex: '#e879f9',
    secondaryHex: '#f5d0fe',
    shapeSummary: 'Magenta gravity-well accretion core',
    spawnDescription: 'Unlocks Wave 9',
    behaviorSummary: 'Sweeps curved orbital paths projecting a distortion field that pulls nearby ships inward.',
    counterplayTip: 'Tap Dash to snap cleanly out of its gravity field and repel nearby hazards.',
  },
  {
    kind: 'stalker',
    name: 'Phase Stalker',
    unlockWave: 12,
    accentHex: '#22d3ee',
    secondaryHex: '#a855f7',
    shapeSummary: 'Electric cyan-violet quantum kite',
    spawnDescription: 'Unlocks Wave 12 (2x6 Time Surge)',
    behaviorSummary: 'Projects a target reticle ahead of your vector, blinks in after a telegraph beat, and lunges.',
    counterplayTip: 'Reverse course or juke perpendicular the moment the reticle appears.',
  },
] as const;

export function getEnemyEntry(kind: NamedEnemyKind): EnemyCatalogEntry {
  return ENEMY_CATALOG.find((e) => e.kind === kind) ?? ENEMY_CATALOG[0];
}
