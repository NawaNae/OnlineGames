export class Transport {
  constructor(mode = 'local', role = 'local') {
    this.mode = mode;
    this.role = role; // 'local' | 'host' | 'guest'
    this.state = 'idle'; // 'idle' | 'connecting' | 'connected' | 'disconnected' | 'error'
    this._msgHandlers = new Set();
    this._stateHandlers = new Set();
  }

  onMessage(cb) {
    this._msgHandlers.add(cb);
    return () => this._msgHandlers.delete(cb);
  }

  onStateChange(cb) {
    this._stateHandlers.add(cb);
    return () => this._stateHandlers.delete(cb);
  }

  _emitMessage(raw, fromPeerId = null) {
    for (const cb of [...this._msgHandlers]) cb(raw, fromPeerId);
  }

  _setState(nextState, info = {}) {
    this.state = nextState;
    for (const cb of [...this._stateHandlers]) cb(nextState, info);
  }

  send(_raw) {}

  disconnect() {
    this._setState('disconnected');
  }
}
