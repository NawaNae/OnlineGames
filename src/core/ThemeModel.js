const STORAGE_KEY = 'tabletop_hub_theme_v1';
const MOTION_STORAGE_KEY = 'tabletop_hub_motion_v1';
const VALID_COLOR_MODES = new Set(['auto', 'light', 'dark']);
const VALID_STYLE_THEMES = new Set(['tactile', 'minimal']);
const VALID_MOTION_MODES = new Set(['full', 'reduced']);

export class ThemeModel {
  constructor(storage = globalThis.localStorage) {
    this._storage = storage;
    this._theme = this._load();
    this._motionMode = this._loadMotion();
  }

  _load() {
    try {
      const raw = this._storage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          colorMode: VALID_COLOR_MODES.has(parsed.colorMode) ? parsed.colorMode : 'auto',
          styleTheme: VALID_STYLE_THEMES.has(parsed.styleTheme) ? parsed.styleTheme : 'tactile',
        };
      }
    } catch {
      // Ignore malformed storage
    }
    return { colorMode: 'auto', styleTheme: 'tactile' };
  }

  _loadMotion() {
    try {
      const raw = this._storage?.getItem(MOTION_STORAGE_KEY);
      if (VALID_MOTION_MODES.has(raw)) return raw;
    } catch {
      // Ignore malformed storage
    }
    return 'full';
  }

  _save() {
    try {
      this._storage?.setItem(STORAGE_KEY, JSON.stringify(this._theme));
    } catch {
      // Ignore storage errors
    }
  }

  getTheme() {
    return { ...this._theme };
  }

  getMotionMode() {
    return this._motionMode;
  }

  setMotionMode(mode) {
    if (!VALID_MOTION_MODES.has(mode)) return this._motionMode;
    this._motionMode = mode;
    try {
      this._storage?.setItem(MOTION_STORAGE_KEY, mode);
    } catch {
      // Ignore storage errors
    }
    return this._motionMode;
  }

  setColorMode(mode) {
    if (!VALID_COLOR_MODES.has(mode)) return this.getTheme();
    this._theme = { ...this._theme, colorMode: mode };
    this._save();
    return this.getTheme();
  }

  setStyleTheme(style) {
    if (!VALID_STYLE_THEMES.has(style)) return this.getTheme();
    this._theme = { ...this._theme, styleTheme: style };
    this._save();
    return this.getTheme();
  }

  resolveColorMode(systemPrefersDark) {
    if (this._theme.colorMode === 'auto') {
      return systemPrefersDark ? 'dark' : 'light';
    }
    return this._theme.colorMode;
  }

  applyToDocument(doc = globalThis.document, win = globalThis.window) {
    if (!doc?.documentElement) return;
    const prefersDark = Boolean(win?.matchMedia?.('(prefers-color-scheme: dark)').matches);
    const resolved = this.resolveColorMode(prefersDark);
    doc.documentElement.dataset.colorMode = resolved;
    doc.documentElement.dataset.colorPref = this._theme.colorMode;
    doc.documentElement.dataset.styleTheme = this._theme.styleTheme;
    doc.documentElement.dataset.motion = this._motionMode;
  }
}
