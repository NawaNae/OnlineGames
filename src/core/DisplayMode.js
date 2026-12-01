/**
 * Pure display & viewport helpers for PWA App Mode, fullscreen orientation,
 * auto board rotation (Banqi / Junqi), Roulette spotlight mode, and viewport fit scaling.
 */

export function isStandaloneAppMode(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  try {
    if (win.navigator?.standalone === true) return true;
    if (typeof win.matchMedia === 'function') {
      if (win.matchMedia('(display-mode: standalone)').matches) return true;
      if (win.matchMedia('(display-mode: fullscreen)').matches) return true;
      if (win.matchMedia('(display-mode: minimal-ui)').matches) return true;
    }
  } catch {
    // Ignore unsupported matchMedia environments
  }
  return false;
}

export function getViewportMetrics(win = typeof window !== 'undefined' ? window : null) {
  const width = Number(win?.innerWidth || 0);
  const height = Number(win?.innerHeight || 0);
  const orientation = width > height ? 'landscape' : 'portrait';
  let coarsePointer = false;
  try {
    coarsePointer = Boolean(win?.matchMedia?.('(pointer: coarse)')?.matches);
  } catch {
    coarsePointer = false;
  }
  const shortSide = Math.min(width, height);
  const longSide = Math.max(width, height);
  // Phone or tablet: either coarse pointer or compact/tablet dimensions
  const isHandheld = coarsePointer || (shortSide > 0 && shortSide <= 900 && longSide <= 1366);
  const isTallHandheldPortrait = orientation === 'portrait' && isHandheld && width <= 1024;

  return {
    width,
    height,
    orientation,
    isHandheld,
    isTallHandheldPortrait,
  };
}

export function computeFitScale(contentW, contentH, availW, availH, minScale = 0.45) {
  if (!Number.isFinite(contentW) || !Number.isFinite(contentH) || contentW <= 0 || contentH <= 0) {
    return 1;
  }
  if (!Number.isFinite(availW) || !Number.isFinite(availH) || availW <= 0 || availH <= 0) {
    return 1;
  }
  if (contentW <= availW + 1 && contentH <= availH + 1) {
    return 1;
  }
  const raw = Math.min(1, availW / contentW, availH / contentH);
  return Math.max(minScale, Number(raw.toFixed(4)));
}

/**
 * Determines whether a rectangular board (Banqi 8x4 or Junqi 5x12) should render
 * in its 90-degree transposed orientation so its long axis matches the viewport.
 *
 * - banqi (natural 8x4 horizontal): auto-rotates to 4x8 vertical on fullscreen portrait handheld
 * - junqi (natural 5x12 vertical): auto-rotates to 12x5 horizontal on fullscreen landscape
 * - override ('rotated' | 'natural' | null) lets players flip back anytime.
 */
export function resolveBoardRotation(gameId, {
  isFullscreen = false,
  orientation = 'portrait',
  isHandheld = false,
  override = null,
} = {}) {
  if (override === 'rotated') return true;
  if (override === 'natural') return false;
  if (!isFullscreen) return false;

  if (gameId === 'banqi') {
    return orientation === 'portrait' && isHandheld;
  }
  if (gameId === 'junqi') {
    return orientation === 'landscape';
  }
  return false;
}

export function isPortraitHandheldRouletteSpotlight({
  isFullscreen = false,
  orientation = 'portrait',
  isTallHandheldPortrait = false,
} = {}) {
  return Boolean(isFullscreen && orientation === 'portrait' && isTallHandheldPortrait);
}

/**
 * Classifies the available fullscreen stage viewport into a responsive density tier
 * so desktop & large tablets expand game tables/cards/wheels generously instead of
 * inheriting compact phone-sized overrides.
 */
export function resolveFullscreenTier(availW, availH) {
  if (!Number.isFinite(availW) || !Number.isFinite(availH) || availW <= 0 || availH <= 0) {
    return 'medium';
  }
  const shortSide = Math.min(availW, availH);
  if (shortSide <= 540 || availW < 640) return 'compact';
  if (availW >= 1040 && availH >= 640) return 'large';
  return 'medium';
}
