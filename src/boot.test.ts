import assert from 'node:assert/strict';
import test from 'node:test';
import {
  completeBootLoader,
  isBootLoadingActive,
  setBootProgress,
  waitForFontsReady,
} from './boot';

test('boot helpers operate safely in headless runtime and delegate to window.__npBoot', async () => {
  assert.equal(isBootLoadingActive(), false);
  assert.doesNotThrow(() => setBootProgress(50));
  assert.doesNotThrow(() => completeBootLoader());
  await waitForFontsReady(10);

  const calls: Array<string | number | boolean> = [];
  let active = true;
  (globalThis as unknown as { window?: unknown }).window = {
    setTimeout,
    __npBoot: {
      isActive: () => active,
      setProgress: (pct: number) => calls.push(pct),
      complete: (immediate = false) => {
        active = false;
        calls.push(`complete:${immediate}`);
      },
    },
  };

  try {
    assert.equal(isBootLoadingActive(), true);
    setBootProgress(75);
    completeBootLoader(true);
    assert.equal(isBootLoadingActive(), false);
    assert.deepEqual(calls, [75, 'complete:true']);
  } finally {
    delete (globalThis as unknown as { window?: unknown }).window;
  }
});
