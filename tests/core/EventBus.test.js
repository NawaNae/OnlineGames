import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from '../../src/core/EventBus.js';

test('EventBus subscribes, emits payload, and unsubscribes cleanly', () => {
  const bus = new EventBus();
  const received = [];
  const off = bus.on('move', (payload) => received.push(payload));

  bus.emit('move', { from: 1, to: 2 });
  assert.deepEqual(received, [{ from: 1, to: 2 }]);

  off();
  bus.emit('move', { from: 3, to: 4 });
  assert.equal(received.length, 1);
});

test('EventBus once listener fires only once', () => {
  const bus = new EventBus();
  let count = 0;
  bus.once('ready', () => { count += 1; });

  bus.emit('ready');
  bus.emit('ready');
  assert.equal(count, 1);
});
