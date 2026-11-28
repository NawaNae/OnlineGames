import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MESSAGE_TYPES,
  createMessage,
  parseMessage,
  encodeSignalPayload,
  decodeSignalPayload,
} from '../../src/core/network/Protocol.js';

test('Protocol creates and parses valid envelope messages', () => {
  const raw = createMessage(MESSAGE_TYPES.ACTION, { type: 'move', from: [0, 0] }, 'P-ABC123');
  const parsed = parseMessage(raw);

  assert.equal(parsed.v, 1);
  assert.equal(parsed.type, MESSAGE_TYPES.ACTION);
  assert.equal(parsed.senderId, 'P-ABC123');
  assert.deepEqual(parsed.payload, { type: 'move', from: [0, 0] });
  assert.equal(typeof parsed.ts, 'number');
});

test('Protocol rejects malformed or unknown messages', () => {
  assert.equal(parseMessage('not-json'), null);
  assert.equal(parseMessage(JSON.stringify({ v: 99, type: 'UNKNOWN' })), null);
});

test('Protocol encodes and decodes WebRTC SDP signal payloads losslessly', () => {
  const sdp = { type: 'offer', sdp: 'v=0\r\no=- 12345 2 IN IP4 127.0.0.1\r\n' };
  const token = encodeSignalPayload(sdp);
  assert.equal(typeof token, 'string');
  assert.doesNotMatch(token, /[+/=]/); // URL-safe base64url

  const decoded = decodeSignalPayload(token);
  assert.deepEqual(decoded, sdp);
});

test('Protocol supports lobby ready, role switch, start, and return-lobby messages', () => {
  for (const type of [
    MESSAGE_TYPES.READY_STATE,
    MESSAGE_TYPES.ROLE_SWITCH,
    MESSAGE_TYPES.START_GAME,
    MESSAGE_TYPES.RETURN_LOBBY,
    MESSAGE_TYPES.ROOM_OPTIONS,
  ]) {
    const raw = createMessage(type, { ok: true }, 'P-TEST');
    const parsed = parseMessage(raw);
    assert.equal(parsed?.type, type);
  }
});
