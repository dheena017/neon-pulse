const PREFIX = 'neon_pulse_';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function createSafeStorage(getBacking: () => StorageLike | undefined) {
  return {
    getNumber(key: string, fallback = 0): number {
      try {
        const storage = getBacking();
        if (!storage) return fallback;
        const val = storage.getItem(PREFIX + key);
        if (val === null) return fallback;
        const parsed = Number(val);
        return Number.isFinite(parsed) ? parsed : fallback;
      } catch {
        return fallback;
      }
    },

    setNumber(key: string, value: number): void {
      try {
        const storage = getBacking();
        if (!storage) return;
        storage.setItem(PREFIX + key, String(value));
      } catch {
        // Ignore storage errors in restricted iframe/incognito environments
      }
    },

    getBoolean(key: string, fallback = false): boolean {
      try {
        const storage = getBacking();
        if (!storage) return fallback;
        const val = storage.getItem(PREFIX + key);
        if (val === null) return fallback;
        return val === '1' || val === 'true';
      } catch {
        return fallback;
      }
    },

    setBoolean(key: string, value: boolean): void {
      try {
        const storage = getBacking();
        if (!storage) return;
        storage.setItem(PREFIX + key, value ? '1' : '0');
      } catch {
        // Ignore storage errors in restricted iframe/incognito environments
      }
    },

    getString(key: string, fallback = ''): string {
      try {
        const storage = getBacking();
        if (!storage) return fallback;
        const val = storage.getItem(PREFIX + key);
        return val !== null ? val : fallback;
      } catch {
        return fallback;
      }
    },

    setString(key: string, value: string): void {
      try {
        const storage = getBacking();
        if (!storage) return;
        storage.setItem(PREFIX + key, value);
      } catch {
        // Ignore storage errors in restricted iframe/incognito environments
      }
    },
  };
}

export const SafeStorage = createSafeStorage(() =>
  typeof window !== 'undefined' ? window.localStorage : undefined
);
