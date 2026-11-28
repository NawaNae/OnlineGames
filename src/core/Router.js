export class Router {
  constructor(win = globalThis.window) {
    this._win = win;
    this._listeners = new Set();
    this._onHashChange = () => this._notify();
    this._win?.addEventListener('hashchange', this._onHashChange);
  }

  parseHash(rawHash = this._win?.location?.hash || '#/') {
    const cleaned = rawHash.replace(/^#/, '') || '/';
    const [pathPart, queryPart = ''] = cleaned.split('?');
    const params = Object.fromEntries(new URLSearchParams(queryPart).entries());
    const segments = pathPart.split('/').filter(Boolean);

    if (segments[0] === 'game' && segments[1]) {
      return { name: 'game', gameId: segments[1], params };
    }
    return { name: 'portal', params };
  }

  navigate(hashPath) {
    if (!this._win) return;
    const target = hashPath.startsWith('#') ? hashPath : `#${hashPath}`;
    if (this._win.location.hash === target) {
      this._notify();
      return;
    }
    this._win.location.hash = target;
  }

  onChange(cb) {
    this._listeners.add(cb);
    return () => this._listeners.delete(cb);
  }

  _notify() {
    const route = this.parseHash();
    for (const cb of this._listeners) cb(route);
  }

  destroy() {
    this._win?.removeEventListener('hashchange', this._onHashChange);
    this._listeners.clear();
  }
}
