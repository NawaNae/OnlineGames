import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isStandaloneAppMode,
  getViewportMetrics,
  computeFitScale,
  resolveBoardRotation,
  resolveFullscreenTier,
  isPortraitHandheldRouletteSpotlight,
} from '../../src/core/DisplayMode.js';

test('isStandaloneAppMode detects display-mode standalone, fullscreen, and iOS navigator.standalone', () => {
  assert.equal(isStandaloneAppMode(null), false);
  assert.equal(isStandaloneAppMode({}), false);
  assert.equal(
    isStandaloneAppMode({
      matchMedia: (q) => ({ matches: q.includes('standalone') }),
    }),
    true
  );
  assert.equal(
    isStandaloneAppMode({
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: true },
    }),
    true
  );
  assert.equal(
    isStandaloneAppMode({
      matchMedia: () => ({ matches: false }),
      navigator: { standalone: false },
    }),
    false
  );
});

test('getViewportMetrics classifies mobile portrait, tablet portrait, mobile landscape, and desktop', () => {
  const phoneP = getViewportMetrics({ innerWidth: 390, innerHeight: 844, matchMedia: () => ({ matches: true }) });
  assert.equal(phoneP.orientation, 'portrait');
  assert.equal(phoneP.isHandheld, true);
  assert.equal(phoneP.isTallHandheldPortrait, true);

  const phoneL = getViewportMetrics({ innerWidth: 844, innerHeight: 390, matchMedia: () => ({ matches: true }) });
  assert.equal(phoneL.orientation, 'landscape');
  assert.equal(phoneL.isHandheld, true);
  assert.equal(phoneL.isTallHandheldPortrait, false);

  const tabletP = getViewportMetrics({ innerWidth: 768, innerHeight: 1024, matchMedia: () => ({ matches: true }) });
  assert.equal(tabletP.orientation, 'portrait');
  assert.equal(tabletP.isTallHandheldPortrait, true);

  const desktop = getViewportMetrics({ innerWidth: 1440, innerHeight: 900, matchMedia: () => ({ matches: false }) });
  assert.equal(desktop.orientation, 'landscape');
  assert.equal(desktop.isHandheld, false);
  assert.equal(desktop.isTallHandheldPortrait, false);
});

test('computeFitScale returns 1 when content fits and proportional scale when overflowing', () => {
  assert.equal(computeFitScale(350, 500, 390, 700), 1);
  assert.equal(computeFitScale(400, 800, 400, 400), 0.5);
  assert.equal(computeFitScale(800, 400, 400, 400), 0.5);
  assert.equal(computeFitScale(2000, 2000, 200, 200, 0.45), 0.45);
  assert.equal(computeFitScale(0, 0, 390, 844), 1);
});

test('resolveBoardRotation auto-rotates Banqi on portrait handheld fullscreen and Junqi on landscape fullscreen, honoring override', () => {
  // Banqi (natural 8x4 horizontal): auto-rotates to vertical on portrait handheld fullscreen
  assert.equal(
    resolveBoardRotation('banqi', { isFullscreen: true, orientation: 'portrait', isHandheld: true, override: null }),
    true
  );
  // Banqi on landscape fullscreen stays natural 8x4 horizontal
  assert.equal(
    resolveBoardRotation('banqi', { isFullscreen: true, orientation: 'landscape', isHandheld: true, override: null }),
    false
  );
  // User override always wins
  assert.equal(
    resolveBoardRotation('banqi', { isFullscreen: true, orientation: 'portrait', isHandheld: true, override: 'natural' }),
    false
  );
  assert.equal(
    resolveBoardRotation('banqi', { isFullscreen: false, orientation: 'portrait', isHandheld: true, override: 'rotated' }),
    true
  );

  // Junqi (natural 5x12 vertical): auto-rotates to 12x5 horizontal on landscape fullscreen
  assert.equal(
    resolveBoardRotation('junqi', { isFullscreen: true, orientation: 'landscape', isHandheld: true, override: null }),
    true
  );
  // Junqi on portrait handheld stays natural 5x12 vertical
  assert.equal(
    resolveBoardRotation('junqi', { isFullscreen: true, orientation: 'portrait', isHandheld: true, override: null }),
    false
  );
  // User override flips Junqi back
  assert.equal(
    resolveBoardRotation('junqi', { isFullscreen: true, orientation: 'landscape', isHandheld: true, override: 'natural' }),
    false
  );
});

test('isPortraitHandheldRouletteSpotlight enables gacha wheel overlay on portrait handheld fullscreen', () => {
  assert.equal(
    isPortraitHandheldRouletteSpotlight({ isFullscreen: true, orientation: 'portrait', isTallHandheldPortrait: true }),
    true
  );
  assert.equal(
    isPortraitHandheldRouletteSpotlight({ isFullscreen: true, orientation: 'landscape', isTallHandheldPortrait: false }),
    false
  );
  assert.equal(
    isPortraitHandheldRouletteSpotlight({ isFullscreen: false, orientation: 'portrait', isTallHandheldPortrait: true }),
    false
  );
});

test('resolveFullscreenTier distinguishes compact mobile, medium tablet, and large desktop stages', () => {
  // Phones (portrait & landscape) -> compact
  assert.equal(resolveFullscreenTier(374, 790), 'compact');
  assert.equal(resolveFullscreenTier(824, 348), 'compact');
  assert.equal(resolveFullscreenTier(540, 900), 'compact');
  // Tablets & compact windows -> medium
  assert.equal(resolveFullscreenTier(750, 970), 'medium');
  assert.equal(resolveFullscreenTier(980, 620), 'medium');
  assert.equal(resolveFullscreenTier(1180, 600), 'medium');
  // Desktop & large landscape tablets -> large
  assert.equal(resolveFullscreenTier(1260, 758), 'large');
  assert.equal(resolveFullscreenTier(1420, 858), 'large');
  assert.equal(resolveFullscreenTier(1900, 1038), 'large');
  // Invalid/zero dimensions fall back safely
  assert.equal(resolveFullscreenTier(0, 0), 'medium');
});
