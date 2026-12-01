/**
 * Shared Card Trajectory Flight Engine (zero dependencies, native WAAPI + DOM).
 * Visually shows where every card comes from and where it travels to across
 * poker & tabletop card games, while degrading cleanly in non-DOM test envs.
 */

const FLIGHT_LAYER_ID = 'card-flight-layer';

export function computeFlightArcPoints(start, end, { arcHeight = 28 } = {}) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy);
  const lift = Math.min(Math.max(arcHeight, dist * 0.14), 72);
  const mid = {
    x: (start.x + end.x) / 2,
    y: (start.y + end.y) / 2 - lift,
  };
  const tiltDeg = Math.max(-14, Math.min(14, (dx / Math.max(dist, 80)) * 12));
  return { start, mid, end, dist, tiltDeg };
}

function getOrCreateFlightLayer() {
  if (typeof document === 'undefined' || !document.body) return null;
  let layer = document.getElementById(FLIGHT_LAYER_ID);
  if (!layer) {
    layer = document.createElement('div');
    layer.id = FLIGHT_LAYER_ID;
    layer.className = 'card-flight-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  return layer;
}

function rectToCenter(rect) {
  if (!rect || (rect.width === 0 && rect.height === 0)) return null;
  return {
    x: rect.left + rect.width / 2,
    y: rect.top + rect.height / 2,
    width: rect.width,
    height: rect.height,
  };
}

/**
 * Snapshot bounding rects of motion anchors and specific card elements BEFORE innerHTML updates.
 */
export function captureAnchorRects(rootEl) {
  const map = new Map();
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return map;
  try {
    for (const el of rootEl.querySelectorAll('[data-motion-anchor]')) {
      const key = el.getAttribute('data-motion-anchor');
      const c = rectToCenter(el.getBoundingClientRect?.());
      if (key && c) map.set(`anchor:${key}`, c);
    }
    for (const el of rootEl.querySelectorAll('[data-card-id]')) {
      const id = el.getAttribute('data-card-id');
      const c = rectToCenter(el.getBoundingClientRect?.());
      if (id && c) map.set(`card:${id}`, c);
    }
    for (const el of rootEl.querySelectorAll('[data-draw-idx]')) {
      const idx = el.getAttribute('data-draw-idx');
      const c = rectToCenter(el.getBoundingClientRect?.());
      if (idx !== null && c) map.set(`draw:${idx}`, c);
    }
  } catch {
    // Ignore in stubbed test DOMs without getBoundingClientRect
  }
  return map;
}

function resolvePoint(rootEl, spec, preRects, preferPre = false) {
  if (!spec) return null;
  if (typeof spec === 'object' && Number.isFinite(spec.x) && Number.isFinite(spec.y)) {
    return spec;
  }

  const keys = Array.isArray(spec) ? spec : [spec];
  const lookupPre = (key) => {
    if (!preRects) return null;
    if (preRects.has(key)) return preRects.get(key);
    if (preRects.has(`anchor:${key}`)) return preRects.get(`anchor:${key}`);
    return null;
  };
  const lookupDom = (key) => {
    if (!rootEl || typeof rootEl.querySelector !== 'function') return null;
    let el = null;
    if (key.startsWith('card:')) {
      el = rootEl.querySelector(`[data-card-id="${CSS.escape ? CSS.escape(key.slice(5)) : key.slice(5)}"]`);
    } else if (key.startsWith('draw:')) {
      el = rootEl.querySelector(`[data-draw-idx="${key.slice(5)}"]`);
    } else {
      const anchorName = key.startsWith('anchor:') ? key.slice(7) : key;
      el = rootEl.querySelector(`[data-motion-anchor="${anchorName}"]`);
    }
    return el ? rectToCenter(el.getBoundingClientRect?.()) : null;
  };

  for (const key of keys) {
    if (!key) continue;
    const hit = preferPre ? (lookupPre(key) || lookupDom(key)) : (lookupDom(key) || lookupPre(key));
    if (hit) return hit;
  }
  return null;
}

function findAnchorEl(rootEl, spec) {
  if (!rootEl || typeof rootEl.querySelector !== 'function' || !spec) return null;
  const keys = Array.isArray(spec) ? spec : [spec];
  for (const key of keys) {
    if (typeof key !== 'string') continue;
    if (key.startsWith('card:') || key.startsWith('draw:')) continue;
    const anchorName = key.startsWith('anchor:') ? key.slice(7) : key;
    const el = rootEl.querySelector(`[data-motion-anchor="${anchorName}"]`);
    if (el) return el;
  }
  return null;
}

function pulseElement(el, cls, ms = 420) {
  if (!el || !el.classList) return;
  el.classList.remove(cls);
  // Trigger reflow so repeated pulses replay cleanly
  void el.offsetWidth;
  el.classList.add(cls);
  setTimeout(() => {
    el.classList?.remove(cls);
  }, ms);
}

export class CardFlightManager {
  constructor() {
    this._activeNodes = new Set();
    this._timers = new Set();
    this._busy = false;
    this._onBusyChange = null;
  }

  isBusy() {
    return this._busy;
  }

  _setBusy(nextBusy, cb = null) {
    if (cb) this._onBusyChange = cb;
    if (this._busy === nextBusy) {
      if (!nextBusy && cb) cb(false);
      return;
    }
    this._busy = nextBusy;
    if (typeof this._onBusyChange === 'function') {
      this._onBusyChange(nextBusy);
    }
  }

  cancel({ notify = true } = {}) {
    for (const t of this._timers) clearTimeout(t);
    this._timers.clear();
    for (const node of this._activeNodes) {
      node.remove?.();
    }
    this._activeNodes.clear();
    if (notify) {
      this._setBusy(false);
    } else {
      this._busy = false;
    }
  }

  /**
   * Play a batch of card flights.
   * Each flight: { from, to, cardHtml, delayMs?, durationMs?, arcHeight?, flip?, label? }
   */
  play(rootEl, flights = [], { reduced = false, preRects = null, onBusyChange = null } = {}) {
    this.cancel({ notify: false });
    if (onBusyChange) this._onBusyChange = onBusyChange;

    const layer = getOrCreateFlightLayer();
    if (!layer || !rootEl || !Array.isArray(flights) || flights.length === 0) {
      this._setBusy(false, onBusyChange);
      return;
    }

    const resolved = [];
    for (const f of flights) {
      const start = resolvePoint(rootEl, f.from, preRects, true);
      const end = resolvePoint(rootEl, f.to, preRects, false);
      if (!start || !end) continue;
      // Skip invisible/zero-distance flights unless explicitly flipping in place
      if (!f.flip && Math.hypot(end.x - start.x, end.y - start.y) < 12) continue;
      resolved.push({
        ...f,
        start,
        end,
        fromEl: findAnchorEl(rootEl, f.from),
        toEl: findAnchorEl(rootEl, f.to),
      });
    }

    if (resolved.length === 0) {
      this._setBusy(false, onBusyChange);
      return;
    }

    this._setBusy(true, onBusyChange);
    let maxEndMs = 0;

    for (const item of resolved) {
      const delayMs = reduced
        ? Math.round((item.delayMs || 0) * 0.45)
        : (item.delayMs || 0);
      const durationMs = reduced
        ? Math.min(240, Math.round((item.durationMs || 460) * 0.52))
        : (item.durationMs || 460);
      const endTime = delayMs + durationMs;
      if (endTime > maxEndMs) maxEndMs = endTime;

      const launchTimer = setTimeout(() => {
        this._timers.delete(launchTimer);
        if (item.fromEl) pulseElement(item.fromEl, 'cm-source-pulse', durationMs);

        const arc = computeFlightArcPoints(item.start, item.end, {
          arcHeight: item.arcHeight ?? 28,
        });

        // Subtle trajectory trail line (SVG) so player instantly sees origin -> destination
        const trail = this._spawnTrail(layer, arc, durationMs, item.label);
        if (trail) this._activeNodes.add(trail);

        // Flying card node
        const wrapper = document.createElement('div');
        wrapper.className = 'card-flight-token';
        wrapper.style.left = `${arc.start.x}px`;
        wrapper.style.top = `${arc.start.y}px`;
        wrapper.innerHTML = item.cardHtml || '<div class="pc-card is-back compact"><span class="pc-back-pattern">✦</span></div>';
        layer.appendChild(wrapper);
        this._activeNodes.add(wrapper);

        const dxMid = arc.mid.x - arc.start.x;
        const dyMid = arc.mid.y - arc.start.y;
        const dxEnd = arc.end.x - arc.start.x;
        const dyEnd = arc.end.y - arc.start.y;

        const keyframes = item.flip
          ? [
              { transform: 'translate(-50%, -50%) scale(0.84) perspective(500px) rotateY(155deg)', opacity: 0.72 },
              { transform: `translate(calc(-50% + ${dxMid.toFixed(1)}px), calc(-50% + ${dyMid.toFixed(1)}px)) scale(1.1) rotate(${arc.tiltDeg.toFixed(1)}deg) perspective(500px) rotateY(40deg)`, opacity: 1, offset: 0.52 },
              { transform: `translate(calc(-50% + ${dxEnd.toFixed(1)}px), calc(-50% + ${dyEnd.toFixed(1)}px)) scale(0.98) rotate(0deg) perspective(500px) rotateY(0deg)`, opacity: 0.96 },
            ]
          : [
              { transform: 'translate(-50%, -50%) scale(0.84)', opacity: 0.75 },
              { transform: `translate(calc(-50% + ${dxMid.toFixed(1)}px), calc(-50% + ${dyMid.toFixed(1)}px)) scale(1.09) rotate(${arc.tiltDeg.toFixed(1)}deg)`, opacity: 1, offset: 0.5 },
              { transform: `translate(calc(-50% + ${dxEnd.toFixed(1)}px), calc(-50% + ${dyEnd.toFixed(1)}px)) scale(0.96) rotate(0deg)`, opacity: 0.92 },
            ];

        if (typeof wrapper.animate === 'function') {
          wrapper.animate(keyframes, {
            duration: durationMs,
            easing: 'cubic-bezier(0.22, 0.85, 0.3, 1)',
            fill: 'forwards',
          });
        }

        const landTimer = setTimeout(() => {
          this._timers.delete(landTimer);
          wrapper.remove?.();
          this._activeNodes.delete(wrapper);
          if (trail) {
            trail.remove?.();
            this._activeNodes.delete(trail);
          }
          if (item.toEl) pulseElement(item.toEl, 'cm-target-pulse', 420);
        }, durationMs + 24);
        this._timers.add(landTimer);
      }, delayMs);
      this._timers.add(launchTimer);
    }

    const doneTimer = setTimeout(() => {
      this._timers.delete(doneTimer);
      this._setBusy(false);
    }, maxEndMs + 110);
    this._timers.add(doneTimer);
  }

  _spawnTrail(layer, arc, durationMs, label = '') {
    if (typeof document === 'undefined' || arc.dist < 32) return null;
    const container = document.createElement('div');
    container.className = 'card-flight-trail';
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 800;
    const pathD = `M ${arc.start.x.toFixed(1)} ${arc.start.y.toFixed(1)} Q ${arc.mid.x.toFixed(1)} ${arc.mid.y.toFixed(1)} ${arc.end.x.toFixed(1)} ${arc.end.y.toFixed(1)}`;
    const safeLabel = label
      ? String(label).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      : '';
    container.innerHTML = `
      <svg class="card-flight-trail-svg" viewBox="0 0 ${vw} ${vh}" width="${vw}" height="${vh}">
        <path d="${pathD}" class="card-flight-trail-path" />
        <circle cx="${arc.start.x.toFixed(1)}" cy="${arc.start.y.toFixed(1)}" r="4.5" class="card-flight-trail-dot start" />
        <circle cx="${arc.end.x.toFixed(1)}" cy="${arc.end.y.toFixed(1)}" r="5" class="card-flight-trail-dot end" />
      </svg>
      ${safeLabel ? `<span class="card-flight-label" style="left:${arc.mid.x.toFixed(1)}px;top:${Math.max(24, arc.mid.y - 26).toFixed(1)}px;">${safeLabel}</span>` : ''}
    `;
    layer.appendChild(container);
    if (typeof container.animate === 'function') {
      container.animate(
        [
          { opacity: 0 },
          { opacity: 0.95, offset: 0.18 },
          { opacity: 0.85, offset: 0.78 },
          { opacity: 0 },
        ],
        { duration: durationMs + 20, easing: 'ease-out', fill: 'forwards' },
      );
    }
    return container;
  }

  destroy() {
    this.cancel({ notify: false });
  }
}
