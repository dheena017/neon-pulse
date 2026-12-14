/**
 * Centralized Synthwave Prism visual theme tokens shared across canvas elements,
 * wave chapter palettes, and simulation FX bursts.
 */
export const GAME_THEME = {
  bgBase: '#080512',
  bgSurface: '#120b24',
  arenaCorePrimaryRgba: 'rgba(147, 51, 234, 0.16)',
  arenaCoreSecondaryRgba: 'rgba(219, 39, 119, 0.08)',
  arenaGridLineRgba: 'rgba(232, 121, 249, 0.048)',
  arenaGridNodeRgba: 'rgba(217, 70, 239, 0.24)',
  arenaVignetteRgba: 'rgba(5, 2, 12, 0.62)',
  arenaBezelRgba: 'rgba(8, 5, 18, 0.84)',
  starfieldTints: ['#fae8ff', '#fbcfe8', '#99f6e4', '#fde68a', '#e9d5ff'] as const,

  brandPrimary: '#c026d3',
  brandSecondary: '#e879f9',
  brandBright: '#f5d0fe',

  safePrimary: '#2dd4bf',
  safeBright: '#99f6e4',
  safeMid: '#5eead4',
  safeDeep: '#0d9488',

  slowMoTintRgba: 'rgba(217, 70, 239, 0.085)',
  slowMoBorderRgb: '232, 121, 249',
  goldHex: '#fbbf24',
  goldBrightHex: '#fef08a',
  dangerHex: '#f43f5e',

  bannerTitleHex: '#fae8ff',
  bannerSubHex: '#5eead4',
} as const;
