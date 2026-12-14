import { PlayerCustomization, PlayerUpgrades, RunBoostsState } from '../customization';
import { OverlordGravityMode } from '../pantheon';

export type GamePhase = 'title' | 'playing' | 'paused' | 'dying' | 'gameover' | 'ad';

export type PowerUpType = 'shield' | 'slowmo' | 'multiplier' | 'magnet' | 'nova';

export type EntityKind =
  | 'orb'
  | 'gold_orb'
  | 'drifter'
  | 'seeker'
  | 'lancer'
  | 'splitter'
  | 'splitter_shard'
  | 'vortex'
  | 'stalker'
  | 'powerup_shield'
  | 'powerup_slowmo'
  | 'powerup_multiplier'
  | 'powerup_magnet'
  | 'powerup_nova';

export interface ActivePowerUps {
  shieldTimer: number;
  slowMoTimer: number;
  multiplierTimer: number;
  magnetTimer: number;
}

export interface ShockwaveRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface PulseZone {
  active: boolean;
  x: number;
  y: number;
  r: number;
  charge: number; // 0..1
  timeLeft: number;
  maxTime: number;
}

export interface BossShockwaveHazard {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  speed: number;
  color: string;
  hitPlayer: boolean;
}

export interface BossPerimeterSweep {
  active: boolean;
  telegraph: boolean;
  y: number;
  timer: number;
  maxTimer: number;
}

export interface BossState {
  active: boolean;
  overlordId: number;
  name: string;
  powerName: string;
  accentHex: string;
  secondaryHex: string;
  cycle: number;
  tier: number;
  x: number;
  y: number;
  coreRadius: number;
  timeLeft: number;
  maxTime: number;
  elapsed: number;
  introTimer: number;
  spokeCount: number;
  spokeAngle: number;
  spokeSpin: number;
  beamCycleTimer: number;
  beamActive: boolean;
  beamTelegraph: boolean;
  spiralTimer: number;
  spiralAngle: number;
  goldOrbTimer: number;
  reverseTimer: number;
  shockwaveTimer: number;
  shockwave: BossShockwaveHazard;
  gravityMode: OverlordGravityMode;
  gravityPullActive: boolean;
  gravityTimer: number;
  blinkInterval: number;
  blinkTimer: number;
  blinkTelegraphTimer: number;
  blinkTargetX: number;
  blinkTargetY: number;
  quadrantIndex: number;
  satelliteAngles: number[];
  satelliteOrbitRadius: number;
  satelliteShootTimer: number;
  sweepTimer: number;
  sweep: BossPerimeterSweep;
  starfallTimer: number;
  phaseSubIndex: number;
  scissorOffset: number;
}

export interface PendingRingSpec {
  x: number;
  y: number;
  maxRadius: number;
  color: string;
  life: number;
  lineWidth: number;
}

export interface PendingParticleSpec {
  x: number;
  y: number;
  count: number;
  color: string;
  minSpeed: number;
  maxSpeed: number;
  minSize: number;
  maxSize: number;
  life: number;
}

export interface PendingImpactBurst {
  trauma: number;
  flashAlpha: number;
  flashColor: string;
  rings: PendingRingSpec[];
  particles: PendingParticleSpec[];
}

export interface BestMarkerConfig {
  bestWave?: number;
  bestRunY?: number;
}

export interface Entity {
  id: number;
  kind: EntityKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  spin: number;
  age: number;
  grazed: boolean;
  phaseTimer: number;
  /** True when spawned by an active Overlord rather than normal wave spawning */
  bossOwned?: boolean;
  /** Lancer locked aim angle & state */
  lancerState?: 'telegraph' | 'dash';
  lancerDirX?: number;
  lancerDirY?: number;
  lancerSpeed?: number;
  /** Pulse Splitter sub-state */
  splitterState?: 'drift' | 'charge';
  /** Vortex Orbiter curve sign (+1 clockwise, -1 counter-clockwise) */
  vortexTurnSign?: number;
  /** Phase Stalker sub-state & blink coordinates */
  stalkerState?: 'aim' | 'telegraph' | 'lunge';
  blinkTargetX?: number;
  blinkTargetY?: number;
}

export interface TrailPoint {
  x: number;
  y: number;
  alpha: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  r: number;
  facingAngle: number;
  scaleX: number;
  scaleY: number;
  dashTimer: number;
  dashCooldown: number;
  dashCooldownMax: number;
  dashDirX: number;
  dashDirY: number;
  invulnTimer: number;
  trail: TrailPoint[];
  trailHead: number;
  trailAccum: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface ScorePopup {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

export interface RunSummary {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  orbsCollected: number;
  powerUpsCollected: number;
  grazes: number;
  maxCombo: number;
  waveReached: number;
  bossesCleared: number;
  endY: number;
  survivalSeconds: number;
  revivedThisRun: boolean;
  creditsEarned: number;
  scoreDoubled: boolean;
}

export interface HudBossSnapshot {
  active: boolean;
  overlordId: number;
  name: string;
  powerName: string;
  accentHex: string;
  cycle: number;
  tier: number;
  timeLeft: number;
  maxTime: number;
  beamActive: boolean;
  beamTelegraph: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  score: number;
  bestScore: number;
  shardsEarned: number;
  shieldCharges: number;
  maxShieldCharges: number;
  combo: number;
  comboRatio: number;
  wave: number;
  waveDuration: number;
  waveTimeLeft: number;
  dashCooldown: number;
  dashCooldownMax: number;
  revivedThisRun: boolean;
  pauseAdUsedThisRun: boolean;
  activePowerUps: ActivePowerUps;
  scoreMultiplier: number;
  boss: HudBossSnapshot;
  summary: RunSummary | null;
}

export interface SimEvents {
  collected: number;
  collectedGold: boolean;
  collectedPowerUp: PowerUpType | null;
  shieldShatter: boolean;
  zoneCharging?: boolean;
  zoneCompleted: boolean;
  waveAdvanced?: number | null;
  bossSpawned: boolean;
  bossCleared: boolean;
  bossAttack?: 'beam' | 'shockwave' | 'blink' | 'sweep' | null;
  overlordDefeatedId: number | null;
  grazed: boolean;
  dashed: boolean;
  pulsePush?: boolean;
  enemyBurst?: boolean;
  telegraph: boolean;
  hit: boolean;
  happyTime: boolean;
  newBest: boolean;
  personalBest?: boolean;
  hudDirty: boolean;
  enteredGameOver: boolean;
}

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  pointerX: number;
  pointerY: number;
  pointerActive: boolean;
  dashBuffer: number;
}

export interface SimulationState {
  arenaW: number;
  arenaH: number;
  phase: GamePhase;
  elapsed: number;
  score: number;
  bestScore: number;
  shardsEarned: number;
  shieldCharges: number;
  maxShieldCharges: number;
  upgrades: PlayerUpgrades;
  customization: PlayerCustomization;
  activeBoosts: RunBoostsState;
  orbsCollected: number;
  powerUpsCollected: number;
  grazes: number;
  combo: number;
  comboTimer: number;
  maxCombo: number;
  wave: number;
  waveDuration: number;
  waveTimeLeft: number;
  waveBannerTitle: string;
  waveBannerSubtitle: string;
  waveSpawnStep: number;
  difficulty: number;
  revivedThisRun: boolean;
  pauseAdUsedThisRun: boolean;
  newBestThisRun: boolean;
  lastHappyMilestone: number;
  spawnTimer: number;
  powerUpSpawnTimer: number;
  zoneSpawnTimer: number;
  activePowerUps: ActivePowerUps;
  pulseZone: PulseZone;
  boss: BossState;
  bossesCleared: number;
  bestMarkerScore: number;
  bestMarkerWave: number;
  bestMarkerY: number;
  bestMarkerBeaten: boolean;
  pendingImpacts: PendingImpactBurst[];
  waveBannerTimer: number;
  dyingTimer: number;
  hitstopTimer: number;
  flashAlpha: number;
  flashColor: string;
  trauma: number;
  nextEntityId: number;
  player: Player;
  entities: Entity[];
  particles: Particle[];
  particleCursor: number;
  rings: ShockwaveRing[];
  ringCursor: number;
  popups: ScorePopup[];
  popupCursor: number;
  summary: RunSummary | null;
  ambientTime: number;
}
