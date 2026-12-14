# Neon Pulse

A fast-paced HTML5 Canvas arcade dodge-and-collect starfighter game built with React 19, TypeScript, Tailwind CSS v4, Vite 8, and procedural Web Audio synthesis. Pre-wired with platform adapters for CrazyGames SDK v3, Poki, and Google AdSense H5 Games Ads.

## Features

- **6 Enemy Classes**: Rift Drifter, Void Seeker, Rail Lancer, Pulse Splitter, Vortex Orbiter, and Phase Stalker with wave-gated unlocks and distinct telegraph/counterplay mechanics.
- **20 Overlord Bosses**: Unique Overlord encounters every 5th wave across Waves 5–100 (looping in Overdrive at Wave 105+).
- **Hangar & Loadout**: 6 permanent upgrades (`Engine Speed`, `Shield Charge`, `Shard Magnet`, `Dash Reactor`, `Pulse Overclock`, `Shard Extractor`), 5 ship hulls, 6 neon trails with build synergies, and tactical run boosts.
- **Procedural Audio & Rendering**: Zero external sprite or audio file dependencies—all ships, trails, pickups, enemies, bosses, SFX, and adaptive synth music are rendered and synthesized client-side.
- **Portal SDK Support**: Dedicated build targets inject only the target portal script (`crazygames`, `poki`, or `adsense`) while keeping local development standalone.

## Controls

- **Move**: `WASD` / Arrow keys, mouse pointer, or touch drag
- **Dash / Pulse Push**: `Space` / `Shift` (or mobile Dash control)
- **Start (Title Screen)**: `Space` / `Enter`
- **Pause / Resume**: `P` / `Escape`
- **Mute / Unmute**: `M`

## Getting Started

**Prerequisites:** Node.js (v18+)

```bash
npm install
npm run dev
```

The dev server starts on `http://localhost:3000`.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite dev server on port `3000` |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run unit tests via `tsx --test` |
| `npm run build` | Build standalone production bundle to `dist/` |
| `npm run build:crazygames` | Type-check and build CrazyGames target to `dist-crazygames/` |
| `npm run build:poki` | Type-check and build Poki target to `dist-poki/` |
| `npm run build:adsense` | Type-check and build Google AdSense H5 Games target to `dist-adsense/` |
| `npm run preview` | Preview the production build locally |
| `npm run clean` | Remove generated build directories |
