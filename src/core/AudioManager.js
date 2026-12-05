const STORAGE_KEY = 'tabletop_hub_audio_v1';
const MIN_TURN_ALERT_GAP_MS = 280;

const DEFAULT_SETTINGS = Object.freeze({
  turnAlertEnabled: true,
  turnAlertVolume: 0.6,
  gameSfxEnabled: true,
  gameSfxVolume: 0.7,
});

function clampUnit(value, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(0, Math.min(1, Math.round(num * 100) / 100));
}

export class AudioManager {
  constructor({
    storage = globalThis.localStorage,
    audioContextFactory = null,
    now = () => Date.now(),
  } = {}) {
    this._storage = storage;
    this._audioContextFactory = audioContextFactory;
    this._now = now;
    this._ctx = null;
    this._lastTurnAlertAt = -Infinity;
    this._settings = this._load();
  }

  _load() {
    try {
      const raw = this._storage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          turnAlertEnabled: typeof parsed.turnAlertEnabled === 'boolean'
            ? parsed.turnAlertEnabled
            : DEFAULT_SETTINGS.turnAlertEnabled,
          turnAlertVolume: clampUnit(parsed.turnAlertVolume, DEFAULT_SETTINGS.turnAlertVolume),
          gameSfxEnabled: typeof parsed.gameSfxEnabled === 'boolean'
            ? parsed.gameSfxEnabled
            : DEFAULT_SETTINGS.gameSfxEnabled,
          gameSfxVolume: clampUnit(parsed.gameSfxVolume, DEFAULT_SETTINGS.gameSfxVolume),
        };
      }
    } catch {
      // Ignore malformed storage
    }
    return { ...DEFAULT_SETTINGS };
  }

  _save() {
    try {
      this._storage?.setItem(STORAGE_KEY, JSON.stringify(this._settings));
    } catch {
      // Ignore storage errors
    }
  }

  getSettings() {
    return { ...this._settings };
  }

  isTurnAlertEnabled() {
    return this._settings.turnAlertEnabled;
  }

  getTurnAlertVolume() {
    return this._settings.turnAlertVolume;
  }

  setTurnAlertEnabled(enabled) {
    this._settings = { ...this._settings, turnAlertEnabled: Boolean(enabled) };
    this._save();
    return this.getSettings();
  }

  setTurnAlertVolume(volume) {
    this._settings = {
      ...this._settings,
      turnAlertVolume: clampUnit(volume, this._settings.turnAlertVolume),
    };
    this._save();
    return this.getSettings();
  }

  isGameSfxEnabled() {
    return this._settings.gameSfxEnabled;
  }

  getGameSfxVolume() {
    return this._settings.gameSfxVolume;
  }

  setGameSfxEnabled(enabled) {
    this._settings = { ...this._settings, gameSfxEnabled: Boolean(enabled) };
    this._save();
    return this.getSettings();
  }

  setGameSfxVolume(volume) {
    this._settings = {
      ...this._settings,
      gameSfxVolume: clampUnit(volume, this._settings.gameSfxVolume),
    };
    this._save();
    return this.getSettings();
  }

  _ensureContext() {
    if (this._ctx) return this._ctx;
    try {
      if (typeof this._audioContextFactory === 'function') {
        this._ctx = this._audioContextFactory();
        return this._ctx;
      }
      if (typeof window === 'undefined') return null;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this._ctx = new AudioCtx();
      return this._ctx;
    } catch {
      return null;
    }
  }

  unlock() {
    const ctx = this._ensureContext();
    if (!ctx) return false;
    try {
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        ctx.resume().catch(() => {});
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Gentle, non-harsh 2-note soft chime shared across ALL games (including Taiwan Monopoly).
   * Completely independent from gameSfx settings.
   */
  playTurnAlert({ force = false } = {}) {
    if (!force && !this._settings.turnAlertEnabled) return false;
    const rawVol = this._settings.turnAlertVolume;
    if (!force && rawVol <= 0) return false;
    const vol = force ? Math.max(rawVol, 0.35) : rawVol;

    const ts = this._now();
    if (!force && ts - this._lastTurnAlertAt < MIN_TURN_ALERT_GAP_MS) {
      return false;
    }

    const ctx = this._ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      if (!force) return false;
      this._lastTurnAlertAt = ts;
      try {
        Promise.resolve(ctx.resume?.())
          .then(() => this._synthTurnAlert(ctx, vol))
          .catch(() => {});
        return true;
      } catch {
        return false;
      }
    }

    this._lastTurnAlertAt = ts;
    return this._synthTurnAlert(ctx, vol);
  }

  _synthTurnAlert(ctx, volume) {
    try {
      const now = ctx.currentTime + 0.005;
      const outNode = typeof ctx.createBiquadFilter === 'function'
        ? ctx.createBiquadFilter()
        : null;
      if (outNode) {
        outNode.type = 'lowpass';
        outNode.frequency.setValueAtTime(1400, now);
        outNode.Q?.setValueAtTime?.(0.5, now);
        outNode.connect(ctx.destination);
      }
      const target = outNode || ctx.destination;

      // Soft warm C5 -> E5 marimba-like whisper (mid-register, gentle attack, smooth decay)
      const notes = [
        { freq: 523.25, offset: 0, peak: 0.062 * volume, decay: 0.19 },
        { freq: 659.25, offset: 0.075, peak: 0.052 * volume, decay: 0.24 },
      ];

      for (const note of notes) {
        const start = now + note.offset;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(Math.max(0.0005, note.peak), start + 0.014);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + note.decay);

        osc.connect(gain);
        gain.connect(target);
        osc.start(start);
        osc.stop(start + note.decay + 0.02);
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Game-specific SFX channel (dice, footsteps, events, fanfare, etc.).
   * Controlled independently from turnAlert settings.
   */
  playGameSfx(kind = 'step', stepIdx = 0, { force = false } = {}) {
    if (!force && !this._settings.gameSfxEnabled) return false;
    const rawVol = this._settings.gameSfxVolume;
    if (!force && rawVol <= 0) return false;
    const scale = force ? Math.max(rawVol, 0.35) : rawVol;

    const ctx = this._ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      if (!force) return false;
      try {
        Promise.resolve(ctx.resume?.())
          .then(() => this._synthGameSfx(ctx, kind, stepIdx, scale))
          .catch(() => {});
        return true;
      } catch {
        return false;
      }
    }

    return this._synthGameSfx(ctx, kind, stepIdx, scale);
  }

  _synthGameSfx(ctx, kind, stepIdx, scale) {
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      const amp = (base) => Math.max(0.0005, base * scale);

      if (kind === 'dice') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(220 + (stepIdx % 5) * 45, now);
        gain.gain.setValueAtTime(amp(0.045), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);
        osc.start(now);
        osc.stop(now + 0.05);
      } else if (kind === 'step') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(360 + Math.min(stepIdx, 8) * 38, now);
        osc.frequency.exponentialRampToValueAtTime(520 + Math.min(stepIdx, 8) * 42, now + 0.055);
        gain.gain.setValueAtTime(amp(0.06), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.075);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (kind === 'start') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(587, now);
        osc.frequency.setValueAtTime(880, now + 0.06);
        gain.gain.setValueAtTime(amp(0.07), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.18);
        osc.start(now);
        osc.stop(now + 0.19);
      } else if (kind === 'land') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.09);
        gain.gain.setValueAtTime(amp(0.07), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.17);
      } else if (kind === 'fanfare') {
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.07);
        osc.frequency.setValueAtTime(783.99, now + 0.14);
        osc.frequency.setValueAtTime(1046.5, now + 0.21);
        gain.gain.setValueAtTime(amp(0.075), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.36);
        osc.start(now);
        osc.stop(now + 0.38);
      } else if (kind === 'chime') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(659.25, now);
        osc.frequency.setValueAtTime(880, now + 0.08);
        gain.gain.setValueAtTime(amp(0.06), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.25);
      } else if (kind === 'siren' || kind === 'alarm') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(kind === 'siren' ? 740 : 420, now);
        osc.frequency.linearRampToValueAtTime(kind === 'siren' ? 520 : 280, now + 0.14);
        osc.frequency.linearRampToValueAtTime(kind === 'siren' ? 740 : 360, now + 0.28);
        gain.gain.setValueAtTime(amp(0.045), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.34);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (kind === 'curse' || kind === 'impact') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(kind === 'impact' ? 190 : 260, now);
        osc.frequency.exponentialRampToValueAtTime(72, now + 0.24);
        gain.gain.setValueAtTime(amp(0.055), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.28);
        osc.start(now);
        osc.stop(now + 0.29);
      } else if (kind === 'whoosh') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(920, now + 0.18);
        gain.gain.setValueAtTime(amp(0.05), now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.25);
        osc.start(now);
        osc.stop(now + 0.26);
      } else {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }
}

export const audioManager = new AudioManager();
