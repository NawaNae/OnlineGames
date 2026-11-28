const STORAGE_KEY = 'tabletop_hub_profile_v1';
const AVATARS = ['🦊', '🐼', '🦉', '🐉', '🐯', '🦁', '🐙', '🦄', '🦅', '🐺'];
const ADJECTIVES = ['沉穩', '機敏', '無畏', '儒雅', '逍遙', '靈巧', '神算', '悠然'];
const NOUNS = ['棋士', '旅人', '策士', '行者', '弈客', '掌櫃', '書生', '將領'];
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomGuestId() {
  let out = 'P-';
  for (let i = 0; i < 6; i += 1) {
    out += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return out;
}

function createDefaultProfile() {
  const adj = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const avatar = AVATARS[Math.floor(Math.random() * AVATARS.length)];
  return {
    id: randomGuestId(),
    nickname: `${adj}${noun}`,
    avatar,
  };
}

export class UserProfileModel {
  static AVATARS = AVATARS;

  constructor(storage = globalThis.localStorage) {
    this._storage = storage;
    this._profile = this._load();
  }

  _load() {
    try {
      const raw = this._storage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.id === 'string' && typeof parsed.nickname === 'string') {
          return {
            id: parsed.id,
            nickname: parsed.nickname.trim().slice(0, 20) || '訪客棋士',
            avatar: parsed.avatar || AVATARS[0],
          };
        }
      }
    } catch {
      // Fallback to new profile
    }
    const fresh = createDefaultProfile();
    this._save(fresh);
    return fresh;
  }

  _save(profile) {
    try {
      this._storage?.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage quota / private mode errors
    }
  }

  getProfile() {
    return { ...this._profile };
  }

  update(patch = {}) {
    const next = { ...this._profile };
    if (typeof patch.nickname === 'string') {
      const cleaned = patch.nickname.trim().slice(0, 20);
      if (cleaned.length > 0) next.nickname = cleaned;
    }
    if (typeof patch.avatar === 'string' && patch.avatar.trim()) {
      next.avatar = patch.avatar.trim().slice(0, 4);
    }
    this._profile = next;
    this._save(next);
    return this.getProfile();
  }
}
