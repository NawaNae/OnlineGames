export const PROTOCOL_VERSION = 1;

export const MESSAGE_TYPES = Object.freeze({
  HELLO: 'HELLO',
  ROOM_ROSTER: 'ROOM_ROSTER',
  STATE_SYNC: 'STATE_SYNC',
  ACTION: 'ACTION',
  CHAT: 'CHAT',
  RESET: 'RESET',
  PROFILE_UPDATE: 'PROFILE_UPDATE',
  RESIGN: 'RESIGN',
  PROPOSAL_REQUEST: 'PROPOSAL_REQUEST',
  PROPOSAL_RESPONSE: 'PROPOSAL_RESPONSE',
  READY_STATE: 'READY_STATE',
  ROLE_SWITCH: 'ROLE_SWITCH',
  START_GAME: 'START_GAME',
  RETURN_LOBBY: 'RETURN_LOBBY',
  ROOM_OPTIONS: 'ROOM_OPTIONS',
  AUTH_REJECTED: 'AUTH_REJECTED',
});

const VALID_TYPES = new Set(Object.values(MESSAGE_TYPES));

export function createMessage(type, payload, senderId) {
  if (!VALID_TYPES.has(type)) {
    throw new Error(`Invalid protocol message type: ${type}`);
  }
  return JSON.stringify({
    v: PROTOCOL_VERSION,
    type,
    senderId,
    payload,
    ts: Date.now(),
  });
}

export function parseMessage(raw) {
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!obj || obj.v !== PROTOCOL_VERSION || !VALID_TYPES.has(obj.type)) {
      return null;
    }
    return obj;
  } catch {
    return null;
  }
}

export function encodeSignalPayload(obj) {
  const json = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  const b64 = typeof btoa === 'function'
    ? btoa(binary)
    : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function decodeSignalPayload(token) {
  const cleaned = String(token || '').trim().replace(/-/g, '+').replace(/_/g, '/');
  const padded = cleaned + '='.repeat((4 - (cleaned.length % 4)) % 4);
  let bytes;
  if (typeof atob === 'function') {
    const bin = atob(padded);
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  } else {
    bytes = new Uint8Array(Buffer.from(padded, 'base64'));
  }
  const json = new TextDecoder().decode(bytes);
  return JSON.parse(json);
}
