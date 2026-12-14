import assert from 'node:assert/strict';
import test from 'node:test';
import { SynthMusicEngine } from './music';
import { SoundFX, clampVolume } from './sfx';

test('clampVolume bounds values cleanly between 0 and 1', () => {
  assert.equal(clampVolume(-0.4), 0);
  assert.equal(clampVolume(0.55), 0.55);
  assert.equal(clampVolume(1.8), 1);
  assert.equal(clampVolume(Number.NaN), 0);
});

test('SoundFX tracks sfxVolume and mute state independently without throwing in headless runtime', () => {
  const sfx = new SoundFX(false, 0.72);
  assert.equal(sfx.muted, false);
  assert.equal(sfx.sfxVolume, 0.72);

  sfx.setVolume(0.35);
  assert.equal(sfx.sfxVolume, 0.35);

  sfx.setVolume(2);
  assert.equal(sfx.sfxVolume, 1);

  sfx.setUserMuted(true);
  assert.equal(sfx.muted, true);
  assert.doesNotThrow(() => sfx.uiClick());
  assert.doesNotThrow(() => sfx.collect(3, true));
  assert.doesNotThrow(() => {
    sfx.runStart();
    sfx.dash();
    sfx.pulsePush();
    sfx.graze();
    sfx.telegraph();
    sfx.enemyBurst();
    sfx.bossCue('beam');
    sfx.bossCue('shockwave');
    sfx.bossCue('blink');
    sfx.bossCue('sweep');
    sfx.zoneTick(0.5);
    sfx.zoneComplete();
    sfx.waveUp(6);
    sfx.newBest();
    sfx.shieldShatter();
    sfx.bossSpawn();
    sfx.bossCleared();
    sfx.hit();
    sfx.gameOver();
    sfx.revive();
    sfx.purchase();
    sfx.refund();
    sfx.equip();
    sfx.uiOpen();
    sfx.uiClose();
    sfx.uiDeny();
  });
});

test('SynthMusicEngine maintains independent musicVolume and intensity safely without DOM window', () => {
  const sfx = new SoundFX(false, 0.85);
  const music = new SynthMusicEngine(sfx, false, 0.6);

  assert.equal(music.muted, false);
  assert.equal(music.musicVolume, 0.6);

  music.setVolume(0.25);
  assert.equal(music.musicVolume, 0.25);

  music.setIntensity('ambient');
  music.setIntensity('active');
  music.setIntensity('boss');
  music.setIntensity('paused');
  music.setUserMuted(true);
  assert.equal(music.muted, true);
  music.setPortalMuted(true);
  assert.equal(sfx.portalMutedState, false);
  sfx.setPortalMuted(true);
  assert.equal(sfx.portalMutedState, true);
  assert.doesNotThrow(() => music.unlockAndStart());
  assert.doesNotThrow(() => music.stop());
});
