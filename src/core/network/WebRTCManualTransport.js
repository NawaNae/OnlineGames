import { Transport } from './Transport.js';
import { encodeSignalPayload, decodeSignalPayload } from './Protocol.js';

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

function waitForIceComplete(pc, timeoutMs = 4500) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === 'complete') {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      pc.removeEventListener('icegatheringstatechange', onChange);
      resolve();
    }, timeoutMs);
    const onChange = () => {
      if (pc.iceGatheringState === 'complete') {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onChange);
        resolve();
      }
    };
    pc.addEventListener('icegatheringstatechange', onChange);
  });
}

export class WebRTCManualTransport extends Transport {
  constructor({ role = 'host' } = {}) {
    super('webrtc-manual', role);
    this._peers = new Map(); // peerId -> { pc, dc }
    this._pendingPc = null;
    this._seq = 0;
  }

  _createPeerConnection() {
    if (typeof globalThis.RTCPeerConnection === 'undefined') {
      throw new Error('此瀏覽器不支援 WebRTC');
    }
    const peerId = `manual-${++this._seq}`;
    const pc = new globalThis.RTCPeerConnection({ iceServers: ICE_SERVERS });
    const entry = { pc, dc: null };
    this._peers.set(peerId, entry);

    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === 'disconnected' || st === 'failed' || st === 'closed') {
        this._peers.delete(peerId);
        const openCount = this._countOpen();
        if (this.role === 'host' && openCount > 0) {
          this._setState('connected', { peerCount: openCount, leftPeerId: peerId });
        } else {
          this._setState('disconnected', { reason: st, peerCount: openCount, leftPeerId: peerId });
        }
      }
    };
    return { peerId, pc, entry };
  }

  _countOpen() {
    let n = 0;
    for (const p of this._peers.values()) {
      if (p.dc?.readyState === 'open') n += 1;
    }
    return n;
  }

  _bindDataChannel(peerId, entry, dc) {
    entry.dc = dc;
    dc.onopen = () => this._setState('connected', { peerCount: this._countOpen(), joinedPeerId: peerId });
    dc.onclose = () => {
      this._peers.delete(peerId);
      const openCount = this._countOpen();
      if (this.role === 'host' && openCount > 0) {
        this._setState('connected', { peerCount: openCount, leftPeerId: peerId });
      } else {
        this._setState('disconnected', { peerCount: openCount, leftPeerId: peerId });
      }
    };
    dc.onerror = () => this._setState('error', { message: 'WebRTC 資料通道錯誤' });
    dc.onmessage = (ev) => this._emitMessage(ev.data, peerId);
  }

  async createOfferCode() {
    this.role = 'host';
    if (this._countOpen() === 0) this._setState('connecting');
    const { peerId, pc, entry } = this._createPeerConnection();
    this._pendingPc = pc;
    const dc = pc.createDataChannel('tabletop-game', { ordered: true });
    this._bindDataChannel(peerId, entry, dc);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIceComplete(pc);

    return encodeSignalPayload({
      type: pc.localDescription.type,
      sdp: pc.localDescription.sdp,
    });
  }

  async acceptOfferAndCreateAnswerCode(offerCode) {
    this.role = 'guest';
    this._setState('connecting');
    const { peerId, pc, entry } = this._createPeerConnection();
    this._pendingPc = pc;
    pc.ondatachannel = (ev) => this._bindDataChannel(peerId, entry, ev.channel);

    const remoteDesc = decodeSignalPayload(offerCode);
    await pc.setRemoteDescription(remoteDesc);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitForIceComplete(pc);

    return encodeSignalPayload({
      type: pc.localDescription.type,
      sdp: pc.localDescription.sdp,
    });
  }

  async acceptAnswerCode(answerCode) {
    if (!this._pendingPc) throw new Error('請先產生邀請碼');
    const remoteDesc = decodeSignalPayload(answerCode);
    await this._pendingPc.setRemoteDescription(remoteDesc);
  }

  send(raw) {
    for (const { dc } of this._peers.values()) {
      if (dc?.readyState === 'open') dc.send(raw);
    }
  }

  relay(raw, excludePeerId = null) {
    for (const [peerId, { dc }] of this._peers.entries()) {
      if (peerId !== excludePeerId && dc?.readyState === 'open') dc.send(raw);
    }
  }

  disconnect() {
    for (const { pc, dc } of this._peers.values()) {
      try { dc?.close(); } catch { /* ignore */ }
      try { pc?.close(); } catch { /* ignore */ }
    }
    this._peers.clear();
    this._pendingPc = null;
    super.disconnect();
  }
}
