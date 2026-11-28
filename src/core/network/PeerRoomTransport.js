import { Transport } from './Transport.js';

const PEER_PREFIX = 'tthub-v1-';
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(len = 6) {
  let code = '';
  for (let i = 0; i < len; i += 1) {
    code += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return code;
}

async function loadPeerClass() {
  if (globalThis.Peer) return globalThis.Peer;
  const mod = await import('https://esm.sh/peerjs@1.5.4?bundle');
  return mod.Peer || mod.default;
}

export class PeerRoomTransport extends Transport {
  constructor({ role = 'host', roomCode = '', maxPeers = 12 } = {}) {
    super('webrtc-room', role);
    this.roomCode = (roomCode || generateRoomCode()).toUpperCase();
    this.maxPeers = Math.max(1, maxPeers);
    this._peer = null;
    this._conns = new Map(); // peerId -> DataConnection
  }

  getConnectedPeerCount() {
    let count = 0;
    for (const c of this._conns.values()) {
      if (c.open) count += 1;
    }
    return count;
  }

  async hostRoom() {
    this.role = 'host';
    this._setState('connecting', { roomCode: this.roomCode, peerCount: 0 });
    try {
      const Peer = await loadPeerClass();
      this._peer = new Peer(`${PEER_PREFIX}${this.roomCode}`);
      return await new Promise((resolve, reject) => {
        this._peer.on('open', () => {
          this._setState('connecting', { roomCode: this.roomCode, ready: true, peerCount: 0 });
          resolve(this.roomCode);
        });
        this._peer.on('connection', (conn) => {
          if (this._conns.size >= this.maxPeers) {
            conn.close();
            return;
          }
          this._bindConn(conn);
        });
        this._peer.on('error', (err) => {
          this._setState('error', { message: err?.message || 'PeerJS 連線失敗，可改用手動 WebRTC 信令' });
          reject(err);
        });
      });
    } catch (err) {
      this._setState('error', { message: '無法載入快速房號服務，請改用免伺服器 WebRTC 信令' });
      throw err;
    }
  }

  async joinRoom(code) {
    this.role = 'guest';
    this.roomCode = String(code || '').trim().toUpperCase();
    this._setState('connecting', { roomCode: this.roomCode });
    try {
      const Peer = await loadPeerClass();
      this._peer = new Peer();
      return await new Promise((resolve, reject) => {
        this._peer.on('open', () => {
          const conn = this._peer.connect(`${PEER_PREFIX}${this.roomCode}`, { reliable: true });
          this._bindConn(conn, resolve, reject);
        });
        this._peer.on('error', (err) => {
          this._setState('error', { message: err?.message || '找不到房間或連線逾時' });
          reject(err);
        });
      });
    } catch (err) {
      this._setState('error', { message: '無法載入快速房號服務，請改用免伺服器 WebRTC 信令' });
      throw err;
    }
  }

  _bindConn(conn, onOpenResolve, onErrReject) {
    const peerId = conn.peer || `peer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    this._conns.set(peerId, conn);

    conn.on('open', () => {
      this._setState('connected', {
        roomCode: this.roomCode,
        peerCount: this.getConnectedPeerCount(),
        joinedPeerId: peerId,
      });
      onOpenResolve?.(this.roomCode);
    });
    conn.on('data', (data) => {
      this._emitMessage(typeof data === 'string' ? data : JSON.stringify(data), peerId);
    });
    conn.on('close', () => {
      this._conns.delete(peerId);
      const remaining = this.getConnectedPeerCount();
      if (this.role === 'host' && remaining > 0) {
        this._setState('connected', { roomCode: this.roomCode, peerCount: remaining, leftPeerId: peerId });
      } else {
        this._setState(this.role === 'host' ? 'connecting' : 'disconnected', {
          roomCode: this.roomCode,
          peerCount: remaining,
          leftPeerId: peerId,
        });
      }
    });
    conn.on('error', (err) => {
      this._setState('error', { message: err?.message || '資料通道錯誤' });
      onErrReject?.(err);
    });
  }

  send(raw) {
    for (const conn of this._conns.values()) {
      if (conn?.open) conn.send(raw);
    }
  }

  sendTo(peerId, raw) {
    const conn = this._conns.get(peerId);
    if (conn?.open) conn.send(raw);
  }

  closePeer(peerId) {
    const conn = this._conns.get(peerId);
    if (conn) {
      setTimeout(() => {
        try { conn.close(); } catch { /* ignore */ }
      }, 150);
    }
  }

  relay(raw, excludePeerId = null) {
    for (const [peerId, conn] of this._conns.entries()) {
      if (peerId !== excludePeerId && conn?.open) conn.send(raw);
    }
  }

  disconnect() {
    for (const conn of this._conns.values()) {
      try { conn.close(); } catch { /* ignore */ }
    }
    this._conns.clear();
    try { this._peer?.destroy(); } catch { /* ignore */ }
    this._peer = null;
    super.disconnect();
  }
}
