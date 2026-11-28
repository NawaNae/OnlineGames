import test from 'node:test';
import assert from 'node:assert/strict';
import { UserProfileModel } from '../../src/core/UserProfileModel.js';

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test('UserProfileModel generates persistent guest ID and default profile when storage is empty', () => {
  const storage = createMemoryStorage();
  const model = new UserProfileModel(storage);
  const profile = model.getProfile();

  assert.match(profile.id, /^P-[A-Z0-9]{6}$/);
  assert.ok(profile.nickname.length >= 2);
  assert.ok(profile.avatar);

  const reloaded = new UserProfileModel(storage);
  assert.equal(reloaded.getProfile().id, profile.id);
  assert.equal(reloaded.getProfile().nickname, profile.nickname);
});

test('UserProfileModel updates nickname and avatar safely with sanitization', () => {
  const storage = createMemoryStorage();
  const model = new UserProfileModel(storage);

  const updated = model.update({ nickname: '  棋聖小明  ', avatar: '🐉' });
  assert.equal(updated.nickname, '棋聖小明');
  assert.equal(updated.avatar, '🐉');

  // Empty nickname should not overwrite valid nickname
  const afterBlank = model.update({ nickname: '   ' });
  assert.equal(afterBlank.nickname, '棋聖小明');
});
