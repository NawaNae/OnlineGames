export {
  BOT_DIFFICULTIES,
  BOT_DIFFICULTY_LABELS,
  BOT_AVATARS,
  normalizeDifficulty,
  getDifficultyLabel,
  createBotSeat,
  pickWeightedByDifficulty,
} from './aiCore.js';

const GROUP_BY_GAME = {
  // Classic Perfect-Info Board Games
  xiangqi: 'board',
  chess: 'board',
  gomoku: 'board',
  reversi: 'board',
  go: 'board',
  'chinese-checkers': 'board',

  // Hidden-Info Board & Strategy Games
  banqi: 'hidden',
  junqi: 'hidden',
  battleship: 'hidden',
  'taiwan-monopoly': 'hidden',

  // Classic Card & Poker Games
  'big-two': 'card',
  sevens: 'card',
  'jian-hong-dian': 'card',
  hanafuda: 'card',
  'old-maid': 'card',
  'heart-attack': 'card',

  // Party, Dice & Casino Games
  'last-card': 'party',
  'pepper-row': 'party',
  'yacht-dice': 'party',
  'liars-dice': 'party',
  roulette: 'party',
  blackjack: 'party',
};

const LOADERS = {
  board: () => import('./boardGamesAI.js'),
  hidden: () => import('./hiddenBoardAI.js'),
  card: () => import('./cardGamesAI.js'),
  party: () => import('./partyCasinoAI.js'),
};

const moduleCache = new Map();

export function isAISupported(gameId) {
  return Boolean(GROUP_BY_GAME[gameId]);
}

export async function loadGameAIModule(gameId) {
  const group = GROUP_BY_GAME[gameId];
  if (!group) return null;
  if (!moduleCache.has(group)) {
    moduleCache.set(group, LOADERS[group]());
  }
  return moduleCache.get(group);
}

/**
 * Resolves the next legal action for a bot side.
 * Always passes `model.getPublicStateFor(side)` so AI strictly obeys fog-of-war!
 */
export async function resolveBotAction({
  gameId,
  model,
  side,
  difficulty = 'medium',
  rng = Math.random,
  hasActiveHuman = true,
}) {
  const mod = await loadGameAIModule(gameId);
  if (!mod || typeof mod.chooseAction !== 'function') return null;
  const publicState = model.getPublicStateFor(side);
  return mod.chooseAction({
    gameId,
    model,
    state: publicState,
    side,
    difficulty,
    rng,
    hasActiveHuman,
  });
}

/**
 * Computes natural human-like delay (ms) before dispatching a bot action.
 */
export function computeBotDelayMs({ gameId, state, action, difficulty = 'medium', rng = Math.random }) {
  if (!action) return 350;
  // Heart Attack slap uses difficulty-calibrated reaction speed!
  if (gameId === 'heart-attack' && action.type === 'slap') {
    if (difficulty === 'hard') return Math.round(250 + rng() * 200);
    if (difficulty === 'medium') return Math.round(480 + rng() * 340);
    return Math.round(880 + rng() * 560);
  }
  if (gameId === 'heart-attack' && action.type === 'flip') {
    return Math.round(520 + rng() * 260);
  }
  // Last Card jump-in gives humans a fair reaction window
  if (gameId === 'last-card' && action.type === 'jumpIn') {
    return difficulty === 'hard'
      ? Math.round(480 + rng() * 260)
      : Math.round(750 + rng() * 380);
  }
  if (gameId === 'last-card' && (action.type === 'callLast' || action.type === 'catchLast')) {
    return Math.round(350 + rng() * 300);
  }
  // Round-end continuation (when no human left) pauses briefly so result is visible
  if (action.type === 'nextRound') {
    return 1400;
  }
  // Setup / simultaneous quick actions
  if (action.type === 'ready' || action.type === 'randomize' || action.type === 'toggleHold' || action.type === 'placeBet') {
    return Math.round(220 + rng() * 180);
  }
  // Standard turn moves
  return Math.round(320 + rng() * 240);
}
