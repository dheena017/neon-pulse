import { CustomizationStorage, RUN_BOOSTS_STORAGE_KEY, RunBoostDefinition, RunBoostId, RunBoostsState } from './types';

export const DEFAULT_RUN_BOOSTS: RunBoostsState = {
  aegis_start: false,
  hyper_core: false,
  overdrive_stim: false,
};

export const RUN_BOOST_CATALOG: readonly RunBoostDefinition[] = [
  {
    id: 'aegis_start',
    name: 'Aegis Launch',
    shortLabel: 'Shield Start',
    effectLabel: '+1 Shield & 6.5s Bubble',
    description: 'Begin next run with +1 Shield Charge and an active 6.5s Barrier Shield.',
    cost: 40,
    accentHex: '#34d399',
  },
  {
    id: 'hyper_core',
    name: '2x Hyper Core',
    shortLabel: '2x Start',
    effectLabel: '15s 2x Score & +20% Combo',
    description: 'Begin next run with 15s of 2x Score & Shards and a +20% combo timer.',
    cost: 50,
    accentHex: '#f472b6',
  },
  {
    id: 'overdrive_stim',
    name: 'Overdrive Reactor',
    shortLabel: 'Overdrive',
    effectLabel: '+18% Speed · -0.25s Dash',
    description: 'Grants +18% flight speed, +45px magnet pull, and faster Dash for one run.',
    cost: 60,
    accentHex: '#38bdf8',
  },
] as const;

export function isValidRunBoostId(value: string): value is RunBoostId {
  return RUN_BOOST_CATALOG.some((b) => b.id === value);
}

export function getRunBoostDefinition(id: RunBoostId): RunBoostDefinition {
  return RUN_BOOST_CATALOG.find((b) => b.id === id) ?? RUN_BOOST_CATALOG[0];
}

export function normalizeRunBoosts(boosts?: Partial<RunBoostsState>): RunBoostsState {
  return {
    aegis_start: Boolean(boosts?.aegis_start),
    hyper_core: Boolean(boosts?.hyper_core),
    overdrive_stim: Boolean(boosts?.overdrive_stim),
  };
}

export function countArmedBoosts(boosts?: Partial<RunBoostsState>): number {
  const norm = normalizeRunBoosts(boosts);
  return (
    (norm.aegis_start ? 1 : 0) +
    (norm.hyper_core ? 1 : 0) +
    (norm.overdrive_stim ? 1 : 0)
  );
}

export function loadRunBoosts(storage: CustomizationStorage): RunBoostsState {
  const raw = storage.getString(RUN_BOOSTS_STORAGE_KEY, '');
  const state: RunBoostsState = { ...DEFAULT_RUN_BOOSTS };
  if (!raw) return state;
  for (const token of raw.split(',')) {
    const trimmed = token.trim();
    if (isValidRunBoostId(trimmed)) {
      state[trimmed] = true;
    }
  }
  return state;
}

export function saveRunBoosts(storage: CustomizationStorage, boosts: RunBoostsState): void {
  const active = (Object.keys(boosts) as RunBoostId[]).filter((id) => boosts[id]);
  storage.setString(RUN_BOOSTS_STORAGE_KEY, active.join(','));
}
