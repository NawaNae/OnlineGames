export const BOT_DIFFICULTIES = Object.freeze(['easy', 'medium', 'hard']);

export const BOT_DIFFICULTY_LABELS = Object.freeze({
  easy: '簡單',
  medium: '中等',
  hard: '困難',
});

export const BOT_AVATARS = Object.freeze(['🤖', '🦾', '🧠', '👾', '⚙️']);

export function normalizeDifficulty(diff) {
  const cleaned = String(diff || '').trim().toLowerCase();
  return BOT_DIFFICULTIES.includes(cleaned) ? cleaned : 'medium';
}

export function getDifficultyLabel(diff) {
  return BOT_DIFFICULTY_LABELS[normalizeDifficulty(diff)];
}

export function createBotSeat(side, difficulty = 'medium') {
  const idx = Number.isInteger(side) && side >= 0 ? side : 1;
  const level = normalizeDifficulty(difficulty);
  return {
    id: `BOT-${idx + 1}`,
    nickname: `電腦 ${idx + 1} (${BOT_DIFFICULTY_LABELS[level]})`,
    avatar: BOT_AVATARS[idx % BOT_AVATARS.length],
    isBot: true,
    botDifficulty: level,
    ready: true,
  };
}

export function nowMs() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function pickRandom(arr, rng = Math.random) {
  if (!arr || arr.length === 0) return null;
  return arr[Math.floor(rng() * arr.length)];
}

export function shuffleCopy(arr, rng = Math.random) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Picks an action from [{ action, score }, ...] scaled by difficulty.
 * - hard: chooses among best-scoring actions (within tiny tie epsilon)
 * - medium: prefers top 1-3 actions with moderate preference for the best
 * - easy: mixes suboptimal candidates with higher entropy while avoiding complete nonsense
 */
export function pickWeightedByDifficulty(scoredActions, difficulty = 'medium', rng = Math.random) {
  if (!Array.isArray(scoredActions) || scoredActions.length === 0) return null;
  if (scoredActions.length === 1) return scoredActions[0].action;

  const level = normalizeDifficulty(difficulty);
  const sorted = [...scoredActions].sort((a, b) => b.score - a.score);
  const bestScore = sorted[0].score;

  if (level === 'hard') {
    const ties = sorted.filter((item) => bestScore - item.score <= 1e-6);
    return ties[Math.floor(rng() * ties.length)].action;
  }

  if (level === 'medium') {
    // If there is an overwhelming winning move (e.g. checkmate / immediate win), take it almost always
    if (sorted.length > 1 && bestScore - sorted[1].score >= 5000) {
      return sorted[0].action;
    }
    const pool = sorted.slice(0, Math.min(3, sorted.length));
    const spread = Math.max(1, bestScore - pool[pool.length - 1].score);
    const weights = pool.map((item, idx) => {
      const norm = (item.score - pool[pool.length - 1].score) / spread;
      return Math.exp(norm * 2.2) * (idx === 0 ? 1.5 : 1);
    });
    const total = weights.reduce((s, w) => s + w, 0);
    let r = rng() * total;
    for (let i = 0; i < pool.length; i += 1) {
      r -= weights[i];
      if (r <= 0) return pool[i].action;
    }
    return pool[0].action;
  }

  // easy: wider pool, occasional tactical misses
  const poolSize = Math.min(Math.max(4, Math.ceil(sorted.length * 0.6)), sorted.length);
  const pool = sorted.slice(0, poolSize);
  const minScore = pool[pool.length - 1].score;
  const spread = Math.max(1, bestScore - minScore);
  const weights = pool.map((item) => Math.exp(((item.score - minScore) / spread) * 0.75));
  const total = weights.reduce((s, w) => s + w, 0);
  let r = rng() * total;
  for (let i = 0; i < pool.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return pool[i].action;
  }
  return pool[pool.length - 1].action;
}
