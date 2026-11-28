import { Transport } from './Transport.js';

export class BroadcastTransport extends Transport {
  constructor({ roomCode, role = 'host' }) {
    super('broadcast', role);
    this.roomCode = String(roomCode || 'DEMO').toUpperCase();
    this._channelName = `tabletop_hub_room_${this.roomCode}`;
    this._channel = null;
  }

  connect() {
    if (typeof globalThis.BroadcastChannel === 'undefined') {
      this._setState('error', { message: '此瀏覽器不支援 BroadcastChannel' });
      return;
    }
    this._setState('connecting', { roomCode: this.roomCode });
    this._channel = new globalThis.BroadcastChannel(this._channelName);
    this._channel.onmessage = (ev) => {
      if (ev.data === '__PING__') {
        this._channel?.postMessage('__PONG__');
        if (this.state !== 'connected') this._setState('connected', { roomCode: this.roomCode });
        return;
      }
      if (ev.data === '__PONG__') {
        if (this.state !== 'connected') this._setState('connected', { roomCode: this.roomCode });
        return;
      }
      if (this.state !== 'connected') this._setState('connected', { roomCode: this.roomCode });
      this._emitMessage(ev.data);
    };
    this._channel.postMessage('__PING__');
  }

  send(raw) {
    this._channel?.postMessage(raw);
  }

  disconnect() {
    this._channel?.close();
    this._channel = null;
    super.disconnect();
  }
}
