import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyDeviceMode,
  computeDeviceStageMetrics,
} from './deviceLayout';

test('classifyDeviceMode separates phones, tablets, and desktops across orientations', () => {
  assert.equal(classifyDeviceMode(375, 667, true), 'phone-portrait');
  assert.equal(classifyDeviceMode(390, 844, true), 'phone-portrait');
  assert.equal(classifyDeviceMode(844, 390, true), 'phone-landscape');
  assert.equal(classifyDeviceMode(667, 375, false), 'phone-landscape');
  assert.equal(classifyDeviceMode(768, 1024, true), 'tablet-portrait');
  assert.equal(classifyDeviceMode(1024, 768, true), 'tablet-landscape');
  assert.equal(classifyDeviceMode(1440, 900, false), 'desktop');
  assert.equal(classifyDeviceMode(1280, 720, false), 'desktop');
});

test('phone-landscape fills ultra-wide screen and scales arenaW to match screen ratio', () => {
  const m = computeDeviceStageMetrics({
    viewportW: 844,
    viewportH: 390,
    isCoarsePointer: true,
    phase: 'playing',
    bossActive: false,
  });

  assert.equal(m.deviceMode, 'phone-landscape');
  assert.equal(m.w, 844);
  assert.equal(m.h, 390);
  assert.equal(m.arenaH, 720);
  assert.ok(m.arenaW > 1280 && m.arenaW <= 1680);
});

test('tablet-landscape docks top header and stays crisp 16:9', () => {
  const m = computeDeviceStageMetrics({
    viewportW: 1024,
    viewportH: 768,
    isCoarsePointer: true,
    phase: 'playing',
    bossActive: false,
  });

  assert.equal(m.deviceMode, 'tablet-landscape');
  assert.equal(m.isTouchLayout, true);
  assert.equal(m.arenaW, 1280);
  assert.equal(m.arenaH, 720);
  assert.equal(m.w, 1024);
  assert.equal(m.h, 576);
});

test('portrait layout syncs arena dimensions to measured stage DOM aspect ratio', () => {
  const m = computeDeviceStageMetrics({
    viewportW: 390,
    viewportH: 844,
    isCoarsePointer: true,
    phase: 'playing',
    bossActive: true,
    measuredStageW: 390,
    measuredStageH: 480,
  });

  assert.equal(m.deviceMode, 'phone-portrait');
  assert.equal(m.isPortraitMobile, true);
  assert.equal(m.w, 390);
  assert.equal(m.h, 480);
  const domAspect = 390 / 480;
  const arenaAspect = m.arenaW / m.arenaH;
  assert.ok(Math.abs(domAspect - arenaAspect) < 0.02);
});
