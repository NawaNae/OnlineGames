import {
  normalizeDifficulty,
  pickRandom,
  pickWeightedByDifficulty,
} from './aiCore.js';
import {
  LC_COLORS,
  isCardPlayable,
  canCardJumpIn,
} from '../../games/last-card/LastCardModel.js';
import {
  getCardSpice,
  getRowSpice,
} from '../../games/pepper-row/PepperRowModel.js';
import {
  YACHT_CATEGORIES,
  evaluateCategory,
} from '../../games/yacht-dice/YachtDiceModel.js';
import {
  isValidHigherBid,
  countMatchingDice,
} from '../../games/liars-dice/LiarsDiceModel.js';

// ============================================================================
// 1. Last Card (UNO-style)
// ============================================================================

function getActiveSides(playerCount, resignedSides = []) {
  const res = [];
  for (let i = 0; i < playerCount; i += 1) {
    if (!resignedSides.includes(i)) res.push(i);
  }
  return res;
}

function getNextActiveSide(fromSide, direction, playerCount, resignedSides = []) {
  const dir = direction === -1 ? -1 : 1;
  for (let i = 1; i <= playerCount; i += 1) {
    const cand = (fromSide + dir * i + playerCount * 4) % playerCount;
    if (!resignedSides.includes(cand)) return cand;
  }
  return fromSide;
}

function getPrevActiveSide(fromSide, direction, playerCount, resignedSides = []) {
  return getNextActiveSide(fromSide, direction === -1 ? 1 : -1, playerCount, resignedSides);
}

function pickDominantColor(hand, excludeCardId = null, rng = Math.random) {
  const counts = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of hand || []) {
    if (!c || c.hidden || c.id === excludeCardId) continue;
    if (LC_COLORS.includes(c.color)) {
      counts[c.color] += 1;
    }
  }
  let bestCount = -1;
  let bestColors = [];
  for (const color of LC_COLORS) {
    if (counts[color] > bestCount) {
      bestCount = counts[color];
      bestColors = [color];
    } else if (counts[color] === bestCount) {
      bestColors.push(color);
    }
  }
  return bestColors.length > 0 ? pickRandom(bestColors, rng) : LC_COLORS[0];
}

function chooseLastCardAction(state, side, level, rng) {
  if (!state || state.winner !== null) return null;
  const resigned = state.resignedSides || [];
  if (resigned.includes(side)) return null;

  // Always protect self by calling LAST immediately when vulnerable
  if (state.lastVulnerable?.[side]) {
    return { type: 'callLast', side };
  }

  const myHand = (state.hands?.[side] || []).filter((c) => c && !c.hidden && c.id);

  // Catch opponents who forgot to call LAST (Medium / Hard)
  if (level !== 'easy' && Array.isArray(state.lastVulnerable)) {
    for (let s = 0; s < state.playerCount; s += 1) {
      if (s !== side && !resigned.includes(s) && state.lastVulnerable[s]) {
        if (level === 'hard' || rng() < 0.7) {
          return { type: 'catchLast', targetSide: s };
        }
      }
    }
  }

  // Optional Jump-In when not our turn
  if (state.turn !== side) {
    if (state.options?.allowJumpIn && state.phase === 'play' && state.topCard) {
      const jumpCard = myHand.find((c) => canCardJumpIn(c, state.topCard));
      if (jumpCard && (level === 'hard' || (level === 'medium' && rng() < 0.75))) {
        return { type: 'jumpIn', side, cardId: jumpCard.id };
      }
    }
    return null;
  }

  if (state.phase === 'choose_color') {
    const color = level === 'easy' && rng() < 0.35
      ? pickRandom(LC_COLORS, rng)
      : pickDominantColor(myHand, null, rng);
    return { type: 'chooseColor', color };
  }

  if (state.phase === 'choose_swap_target') {
    const opponents = getActiveSides(state.playerCount, resigned).filter((s) => s !== side);
    if (opponents.length === 0) return null;
    const scoredTargets = opponents.map((s) => {
      const count = state.handCounts?.[s] ?? state.hands?.[s]?.length ?? 99;
      return { action: { type: 'chooseSwapTarget', targetSide: s }, score: -count * 100 };
    });
    return pickWeightedByDifficulty(scoredTargets, level, rng);
  }

  const activeSides = getActiveSides(state.playerCount, resigned);
  const nextSide = getNextActiveSide(side, state.direction, state.playerCount, resigned);
  const prevSide = getPrevActiveSide(side, state.direction, state.playerCount, resigned);
  const nextCount = state.handCounts?.[nextSide] ?? state.hands?.[nextSide]?.length ?? 7;
  const prevCount = state.handCounts?.[prevSide] ?? state.hands?.[prevSide]?.length ?? 7;
  const oppCounts = activeSides
    .filter((s) => s !== side)
    .map((s) => state.handCounts?.[s] ?? state.hands?.[s]?.length ?? 7);
  const minOppCount = oppCounts.length > 0 ? Math.min(...oppCounts) : 7;

  if (state.phase === 'drawn_play') {
    const drawnCard = myHand.find((c) => c.id === state.drawnCardId);
    if (!drawnCard || !isCardPlayable(drawnCard, state.topCard, state.activeColor, state.pendingDrawCount)) {
      return { type: 'passAfterDraw' };
    }
    // On Hard, occasionally hold wild4 for stacking defense or avoid self-sabotaging swap
    if (level === 'hard') {
      if (
        drawnCard.value === 'wild4'
        && myHand.length > 3
        && state.options?.allowDrawStacking
        && nextCount > 2
      ) {
        return { type: 'passAfterDraw' };
      }
      if (drawnCard.value === 'swap' && myHand.length - 1 < minOppCount) {
        return { type: 'passAfterDraw' };
      }
    }
    const action = { type: 'play', cardId: drawnCard.id };
    if (drawnCard.color === 'wild') {
      action.chosenColor = pickDominantColor(myHand, drawnCard.id, rng);
    }
    return action;
  }

  if (state.phase !== 'play') return null;

  const playable = myHand.filter((c) =>
    isCardPlayable(c, state.topCard, state.activeColor, state.pendingDrawCount),
  );
  if (playable.length === 0) {
    return { type: 'draw' };
  }

  const colorCounts = { red: 0, yellow: 0, green: 0, blue: 0 };
  for (const c of myHand) {
    if (LC_COLORS.includes(c.color)) colorCounts[c.color] += 1;
  }

  const scored = playable.map((card) => {
    const action = { type: 'play', cardId: card.id };
    if (card.color === 'wild') {
      action.chosenColor = pickDominantColor(myHand, card.id, rng);
    }

    // Winning card is always top priority
    if (myHand.length === 1) {
      return { action, score: 10000 };
    }

    let score = 0;

    if (state.pendingDrawCount > 0) {
      // Stacking defense: prefer +2 first, save +4 if possible
      score = card.value === 'draw2' ? 600 + colorCounts[card.color] * 5 : 420;
      return { action, score };
    }

    const remainingAfter = myHand.length - 1;
    const isWild = card.color === 'wild';
    const nextDanger = nextCount <= 2;

    if (isWild) {
      if (card.value === 'wild4') {
        score = nextDanger ? 140 : -60;
      } else if (card.value === 'wild_rotate') {
        // Rotating hands gives us prevSide's hand
        const gain = remainingAfter - prevCount;
        score = gain > 0 ? 75 + gain * 25 : -90 + gain * 20;
      } else {
        // Regular wild: save for last
        score = -45;
      }
    } else {
      // Non-wild card: prefer playing from our most abundant color
      score += 40 + (colorCounts[card.color] || 0) * 10;
      if (card.color === state.activeColor) {
        score += 8;
      }

      if (card.value === 'draw2') {
        score += nextDanger ? 130 : 28;
      } else if (card.value === 'skip') {
        score += nextDanger ? 115 : 22;
      } else if (card.value === 'reverse') {
        if (activeSides.length === 2) {
          // Acts as Skip in 2-player (extra turn)
          score += nextDanger ? 120 : 38;
        } else {
          score += nextDanger && prevCount > nextCount ? 105 : 15;
        }
      } else if (card.value === 'swap') {
        const gain = remainingAfter - minOppCount;
        score += gain > 0 ? 95 + gain * 30 : -110 + gain * 25;
      } else {
        // Number card: prefer slightly higher numbers and matching dominant colors
        score += 18 + (Number(card.value) || 0) * 0.6;
      }
    }

    return { action, score };
  });

  return pickWeightedByDifficulty(scored, level, rng);
}

// ============================================================================
// 2. Pepper Row (6 nimmt! style)
// ============================================================================

function choosePepperRowAction(state, side, level, rng) {
  if (!state || state.winner !== null) return null;
  const resigned = state.resignedSides || [];
  if (resigned.includes(side)) return null;

  const rows = state.rows || [];
  if (rows.length !== 4) return null;

  if (state.phase === 'choose_row') {
    if (state.turn !== side) return null;
    const scoredRows = rows.map((row, rowIndex) => {
      const spice = getRowSpice(row);
      const tail = row[row.length - 1] ?? 0;
      // Minimize spice; on hard tie-break by highest tail card
      const tieBreak = level === 'hard' ? tail * 0.05 : 0;
      return {
        action: { type: 'chooseRow', rowIndex },
        score: -spice * 100 + tieBreak,
      };
    });
    return pickWeightedByDifficulty(scoredRows, level, rng);
  }

  if (state.phase !== 'pick') return null;
  if (state.pendingPicks?.[side] !== null && state.pendingPicks?.[side] !== undefined) {
    return null;
  }

  const myHand = (state.hands?.[side] || []).filter((c) => typeof c === 'number');
  if (myHand.length === 0) return null;

  const activeCount = getActiveSides(state.playerCount, resigned).length;
  const opps = Math.max(0, activeCount - 1);
  const rowSpices = rows.map((r) => getRowSpice(r));
  const minRowSpice = Math.min(...rowSpices);
  const cardsOnBoard = rows.reduce((acc, r) => acc + r.length, 0);
  const approxRemainingPool = Math.max(12, 104 - cardsOnBoard - (10 - myHand.length) * activeCount);

  const scored = myHand.map((card) => {
    let bestRow = -1;
    let bestTail = -1;
    for (let i = 0; i < 4; i += 1) {
      const tail = rows[i][rows[i].length - 1];
      if (tail < card && tail > bestTail) {
        bestTail = tail;
        bestRow = i;
      }
    }

    let score = 0;
    const cardSpice = getCardSpice(card);

    if (bestRow === -1) {
      // Smaller than all 4 row tails -> will trigger choose_row
      score = -minRowSpice * 28 - 10;
      // On hard, intentionally taking a tiny 1-2 spice row with a very low card is viable
      if (level === 'hard' && minRowSpice <= 2) {
        score += 14 + Math.max(0, 20 - card) * 0.3;
      }
    } else {
      const row = rows[bestRow];
      const len = row.length;
      const tail = row[len - 1];
      const gap = card - tail;
      const spice = rowSpices[bestRow];
      const slotsLeft = 5 - len; // cards that can be placed before 6th-card bust

      if (len >= 5) {
        // 5-card row: guaranteed bust unless an opponent with a smaller gap busts it first
        const rescueFactor = opps >= 2 ? Math.min(0.4, (gap - 1) * 0.02 * Math.min(opps, 4)) : 0;
        score = -spice * (38 * (1 - rescueFactor)) - 45;
      } else if (gap <= slotsLeft || opps < slotsLeft) {
        // Mathematically impossible to bust this round!
        score = 60 - gap * 1.2 + (len === 4 ? 12 : 0) + cardSpice * 0.8;
      } else {
        // Estimate expected opponent cards landing in (tail, card)
        const expectedBefore = opps * Math.min(1, (gap - 1) / approxRemainingPool);
        const crowdRatio = expectedBefore / Math.max(1, slotsLeft);
        if (len === 4) {
          // 1 opponent card in (tail, card) causes us to bust!
          score = 18 - gap * 1.8 - crowdRatio * (spice * 16 + 22);
        } else if (len === 3) {
          score = 32 - gap * 0.9 - Math.max(0, crowdRatio - 0.35) * (spice * 14 + 18);
        } else {
          // len === 1 or 2: mostly safe unless gap is huge in 5-6P games
          score = 44 - gap * 0.45 - Math.max(0, crowdRatio - 0.6) * (spice * 10 + 12);
        }
        score += cardSpice * 0.5;
      }
    }

    return { action: { type: 'pickCard', side, card }, score };
  });

  return pickWeightedByDifficulty(scored, level, rng);
}

// ============================================================================
// 3. Yacht Dice (Deterministic hold masks — zero toggle loops)
// ============================================================================

const UPPER_CAT_BY_FACE = [null, 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
const UPPER_PAR = Object.freeze({
  ones: 3,
  twos: 6,
  threes: 9,
  fours: 12,
  fives: 15,
  sixes: 18,
});

function countDiceFaces(dice) {
  const counts = [0, 0, 0, 0, 0, 0, 0];
  for (const d of dice) {
    if (d >= 1 && d <= 6) counts[d] += 1;
  }
  return counts;
}

function scoreYachtCategories(dice, sheet, level) {
  const unfilled = YACHT_CATEGORIES.filter((c) => sheet[c.id] === null);
  let upperFilledSum = 0;
  let upperRemainingMax = 0;
  for (let f = 1; f <= 6; f += 1) {
    const id = UPPER_CAT_BY_FACE[f];
    if (sheet[id] !== null) {
      upperFilledSum += sheet[id];
    } else {
      upperRemainingMax += f * 5;
    }
  }
  const bonusAlreadyWon = upperFilledSum >= 63;
  const bonusStillPossible = !bonusAlreadyWon && (upperFilledSum + upperRemainingMax >= 63);
  const turnsLeft = unfilled.length;

  return unfilled.map((cat) => {
    const id = cat.id;
    const pts = evaluateCategory(dice, id);
    let utility = pts;

    if (level === 'easy') {
      // Easy mostly looks at raw points with mild tie-breaking
      utility = pts + (id === 'choice' ? -6 : 0);
      return { action: { type: 'score', category: id }, category: id, pts, score: utility };
    }

    if (id === 'yacht') {
      utility = pts === 50 ? 120 : -(turnsLeft > 5 ? 9 : 4);
    } else if (id === 'largeStraight') {
      utility = pts === 30 ? 62 : -(turnsLeft > 4 ? 12 : 6);
    } else if (id === 'smallStraight') {
      utility = pts === 15 ? 29 : -9;
    } else if (id === 'fullHouse') {
      utility = pts > 0 ? pts + 6 : -15;
    } else if (id === 'fourKind') {
      utility = pts > 0 ? pts + 5 : -14;
    } else if (id === 'choice') {
      // Protect Choice from being burned on low rolls
      utility = pts - 22;
    } else {
      // Upper section (ones..sixes)
      const par = UPPER_PAR[id];
      const delta = pts - par;
      if (bonusAlreadyWon || !bonusStillPossible) {
        utility = pts - par * 0.55;
      } else {
        utility = pts + delta * 1.45;
        if (upperFilledSum + pts >= 63) {
          utility += 35;
        }
        // Zeroing 1s is cheap; zeroing 5s/6s hurts bonus badly
        if (pts === 0) {
          utility = -par * 1.15;
        }
      }
    }

    return { action: { type: 'score', category: id }, category: id, pts, score: utility };
  }).sort((a, b) => b.score - a.score);
}

function findEarlyScoreCategory(dice, sheet, rollsLeft, level) {
  if (sheet.yacht === null && evaluateCategory(dice, 'yacht') === 50) {
    return 'yacht';
  }
  if (sheet.largeStraight === null && evaluateCategory(dice, 'largeStraight') === 30) {
    return 'largeStraight';
  }
  if (
    sheet.smallStraight === null
    && sheet.largeStraight !== null
    && evaluateCategory(dice, 'smallStraight') === 15
  ) {
    return 'smallStraight';
  }
  if (sheet.fullHouse === null && evaluateCategory(dice, 'fullHouse') >= 22) {
    return 'fullHouse';
  }
  if (
    sheet.fourKind === null
    && sheet.yacht !== null
    && evaluateCategory(dice, 'fourKind') >= 22
  ) {
    return 'fourKind';
  }
  // 5-of-a-kind when Yacht is already filled -> score its upper or fourKind immediately
  const counts = countDiceFaces(dice);
  for (let f = 6; f >= 1; f -= 1) {
    if (counts[f] === 5) {
      const upperId = UPPER_CAT_BY_FACE[f];
      if (sheet[upperId] === null && f >= 4) return upperId;
      if (sheet.fourKind === null) return 'fourKind';
      if (sheet.fullHouse === null) return 'fullHouse';
    }
  }
  // On medium/easy, also stop on 4+ of a high upper number if yacht is already filled
  if (level !== 'hard' && rollsLeft === 1 && sheet.yacht !== null && sheet.fourKind !== null) {
    for (let f = 6; f >= 4; f -= 1) {
      if (counts[f] >= 4 && sheet[UPPER_CAT_BY_FACE[f]] === null) {
        return UPPER_CAT_BY_FACE[f];
      }
    }
  }
  return null;
}

function buildMaskForValues(dice, targetValues) {
  const remaining = [...targetValues];
  return dice.map((d) => {
    const idx = remaining.indexOf(d);
    if (idx !== -1) {
      remaining.splice(idx, 1);
      return true;
    }
    return false;
  });
}

function computeDesiredHoldMask(dice, sheet, rollsLeft, level) {
  const counts = countDiceFaces(dice);

  // Easy: simple deterministic hold of most frequent face (preferring higher)
  if (level === 'easy') {
    let bestFace = 6;
    let bestCnt = -1;
    for (let f = 6; f >= 1; f -= 1) {
      if (counts[f] > bestCnt) {
        bestCnt = counts[f];
        bestFace = f;
      }
    }
    return dice.map((d) => d === bestFace);
  }

  let bestMask = [false, false, false, false, false];
  let bestVal = 4; // baseline reroll all 5 dice

  const consider = (mask, val) => {
    if (val > bestVal) {
      bestVal = val;
      bestMask = mask;
    }
  };

  // 1. Evaluate holding duplicates of each face (for Yacht / 4K / FH / Upper)
  for (let f = 1; f <= 6; f += 1) {
    const c = counts[f];
    if (c < 2) continue;
    const upperOpen = sheet[UPPER_CAT_BY_FACE[f]] === null;
    const yachtOpen = sheet.yacht === null;
    const fourOpen = sheet.fourKind === null;
    const fhOpen = sheet.fullHouse === null;

    let val = 0;
    if (c >= 4) {
      val = 65 + f * 3 + (yachtOpen ? 28 : 0) + (fourOpen ? 16 : 0) + (upperOpen ? f * 3.5 : 0);
    } else if (c === 3) {
      val = 38 + f * 2.8 + (yachtOpen ? 12 : 0) + (fourOpen ? 14 : 0) + (fhOpen ? 14 : 0) + (upperOpen ? f * 3.2 : 0);
    } else {
      // Pair
      val = 14 + f * 2.2 + (upperOpen ? f * 2.5 : 0) + (fourOpen ? 5 : 0) + (fhOpen ? 5 : 0);
    }
    consider(dice.map((d) => d === f), val);
  }

  // 2. Evaluate holding two pairs when Full House is open
  if (sheet.fullHouse === null) {
    const pairs = [];
    for (let f = 1; f <= 6; f += 1) {
      if (counts[f] === 2) pairs.push(f);
    }
    if (pairs.length === 2) {
      const [p1, p2] = pairs;
      const val = 30 + (p1 + p2) * 2.4 + (rollsLeft === 2 ? 6 : 2);
      consider(dice.map((d) => d === p1 || d === p2), val);
    }
  }

  // 3. Evaluate holding straight draws if Large or Small Straight is open
  const lsOpen = sheet.largeStraight === null;
  const ssOpen = sheet.smallStraight === null;
  if (lsOpen || ssOpen) {
    const uniq = new Set(dice);
    const fourSeqs = [
      { seq: [2, 3, 4, 5], openEnded: true },
      { seq: [1, 2, 3, 4], openEnded: false },
      { seq: [3, 4, 5, 6], openEnded: false },
    ];
    for (const { seq, openEnded } of fourSeqs) {
      if (seq.every((v) => uniq.has(v))) {
        const val = (lsOpen ? (openEnded ? 54 : 44) : 0) + (ssOpen ? 22 : 0);
        consider(buildMaskForValues(dice, seq), val);
      }
    }

    // 4-of-5 inside straight for Large Straight
    if (lsOpen) {
      const insideSeqs = [
        [1, 2, 4, 5],
        [1, 3, 4, 5],
        [1, 2, 3, 5],
        [2, 3, 5, 6],
        [2, 4, 5, 6],
        [2, 3, 4, 6],
      ];
      for (const seq of insideSeqs) {
        if (seq.every((v) => uniq.has(v))) {
          consider(buildMaskForValues(dice, seq), 28 + (rollsLeft === 2 ? 6 : 0));
        }
      }
    }

    // 3-in-a-row draw when 2 rolls remain
    if (rollsLeft === 2) {
      const threeSeqs = [[2, 3, 4], [3, 4, 5]];
      for (const seq of threeSeqs) {
        if (seq.every((v) => uniq.has(v))) {
          consider(buildMaskForValues(dice, seq), 19 + (lsOpen ? 6 : 0) + (ssOpen ? 5 : 0));
        }
      }
    }
  }

  // 4. Fallback: hold 5s/6s if Choice or fives/sixes are open
  if (sheet.sixes === null || sheet.choice === null) {
    const hasSix = dice.some((d) => d === 6);
    if (hasSix) {
      consider(dice.map((d) => d === 6), 12);
    }
  }
  if (sheet.fives === null && dice.some((d) => d === 5)) {
    consider(dice.map((d) => d === 5), 10);
  }

  return bestMask;
}

function chooseYachtDiceAction(state, side, level, rng) {
  if (!state || state.winner !== null) return null;
  if (state.turn !== side) return null;

  if (state.rollsLeft === 3) {
    return { type: 'roll' };
  }

  const sheet = state.sheets?.[side];
  const dice = state.dice;
  if (!sheet || !Array.isArray(dice) || dice.length !== 5) return null;

  const scoredCats = scoreYachtCategories(dice, sheet, level);
  if (scoredCats.length === 0) return null;

  if (state.rollsLeft <= 0) {
    return pickWeightedByDifficulty(scoredCats, level, rng);
  }

  // Check if current dice already achieve a high-value unfilled category
  const earlyCat = findEarlyScoreCategory(dice, sheet, state.rollsLeft, level);
  if (earlyCat && sheet[earlyCat] === null) {
    return { type: 'score', category: earlyCat };
  }

  const desiredHeld = computeDesiredHoldMask(dice, sheet, state.rollsLeft, level);

  // If holding all 5 dice, score immediately instead of wasting a roll
  if (desiredHeld.every(Boolean)) {
    return scoredCats[0].action;
  }

  // Deterministically align state.held toward desiredHeld (at most 5 toggles -> then roll)
  const currentHeld = state.held || [false, false, false, false, false];
  for (let i = 0; i < 5; i += 1) {
    if (Boolean(currentHeld[i]) !== Boolean(desiredHeld[i])) {
      return { type: 'toggleHold', index: i };
    }
  }

  return { type: 'roll' };
}

// ============================================================================
// 4. Liar's Dice (Exact Binomial Probability)
// ============================================================================

function nCr(n, k) {
  if (k < 0 || k > n) return 0;
  if (k === 0 || k === n) return 1;
  const m = Math.min(k, n - k);
  let res = 1;
  for (let i = 1; i <= m; i += 1) {
    res = (res * (n - m + i)) / i;
  }
  return res;
}

function binomialPmf(n, k, p) {
  if (k < 0 || k > n) return 0;
  return nCr(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
}

function binomialAtLeast(n, k, p) {
  if (k <= 0) return 1;
  if (k > n) return 0;
  let sum = 0;
  for (let i = k; i <= n; i += 1) {
    sum += binomialPmf(n, i, p);
  }
  return Math.min(1, Math.max(0, sum));
}

function evaluateBidOdds(myDice, unknownCount, quantity, face, wildOnes, onesBroken) {
  const effectiveOnesBroken = onesBroken || (face === 1 && wildOnes);
  const tally = countMatchingDice([myDice], face, {
    wildOnes,
    onesBroken: effectiveOnesBroken,
  });
  const myMatches = tally.total;
  const p = tally.wildActive ? 1 / 3 : 1 / 6;
  const needed = quantity - myMatches;
  const pAtLeast = binomialAtLeast(unknownCount, needed, p);
  const pExact = binomialPmf(unknownCount, needed, p);
  const expected = myMatches + unknownCount * p;
  return { myMatches, p, needed, pAtLeast, pExact, expected };
}

function chooseLiarsDiceAction(state, side, level, rng, hasActiveHuman) {
  if (!state || state.winner !== null) return null;
  const resigned = state.resignedSides || [];
  if (resigned.includes(side)) return null;

  if (state.phase === 'reveal') {
    return hasActiveHuman ? null : { type: 'nextRound' };
  }

  if (state.phase !== 'bidding' || state.turn !== side) return null;

  const myDice = (state.hands?.[side] || []).filter((v) => typeof v === 'number');
  const totalDice = state.totalActiveDice ?? 0;
  if (myDice.length === 0 || totalDice <= 0) return null;

  const unknownCount = Math.max(0, totalDice - myDice.length);
  const wildOnes = Boolean(state.options?.wildOnes);
  const onesBroken = Boolean(state.onesBroken);
  const allowSpotOn = Boolean(state.options?.allowSpotOn);
  const currentBid = state.currentBid || null;

  // Generate all reasonable legal higher bids first
  const minQ = currentBid ? currentBid.quantity : 1;
  const maxQ = Math.min(totalDice, minQ + 3);
  const legalBids = [];
  for (let q = minQ; q <= maxQ; q += 1) {
    for (let f = 1; f <= 6; f += 1) {
      if (isValidHigherBid(currentBid, { quantity: q, face: f }, totalDice).ok) {
        legalBids.push({ quantity: q, face: f });
      }
    }
  }

  if (currentBid) {
    const bidOdds = evaluateBidOdds(
      myDice,
      unknownCount,
      currentBid.quantity,
      currentBid.face,
      wildOnes,
      onesBroken,
    );

    // Impossible bid -> always challenge!
    if (bidOdds.pAtLeast <= 0) {
      return { type: 'challenge', side };
    }

    // No legal higher bid exists -> challenge (or spotOn if high exact probability)
    if (legalBids.length === 0) {
      if (allowSpotOn && level !== 'easy' && bidOdds.pExact > 0.35 && bidOdds.pAtLeast >= 0.35) {
        return { type: 'spotOn', side };
      }
      return { type: 'challenge', side };
    }

    // Consider Spot On (剛好!) on Medium/Hard when exact probability is high and bid isn't clearly false
    if (
      allowSpotOn
      && level !== 'easy'
      && bidOdds.pExact > 0.28
      && bidOdds.pAtLeast >= 0.30
      && bidOdds.pAtLeast < 0.55
    ) {
      if (level === 'hard' || rng() < 0.65) {
        return { type: 'spotOn', side };
      }
    }

    const threshold = level === 'hard'
      ? 0.34
      : (level === 'medium' ? 0.28 : 0.18 + (rng() - 0.5) * 0.14);

    if (bidOdds.pAtLeast < threshold) {
      return { type: 'challenge', side };
    }

    // On Hard, also challenge if every legal raise is nearly suicidal and current bid is shaky
    if (level === 'hard' && bidOdds.pAtLeast < 0.52) {
      let bestRaiseOdds = 0;
      for (const cand of legalBids) {
        const o = evaluateBidOdds(myDice, unknownCount, cand.quantity, cand.face, wildOnes, onesBroken);
        if (o.pAtLeast > bestRaiseOdds) bestRaiseOdds = o.pAtLeast;
      }
      if (bestRaiseOdds < 0.16) {
        return { type: 'challenge', side };
      }
    }
  }

  if (legalBids.length === 0) {
    return currentBid ? { type: 'challenge', side } : null;
  }

  const minLegalQ = legalBids[0].quantity;
  const scoredBids = legalBids.map(({ quantity, face }) => {
    const odds = evaluateBidOdds(myDice, unknownCount, quantity, face, wildOnes, onesBroken);
    const jumpPenalty = (quantity - minLegalQ) * 24;
    const distFromExpected = Math.abs(quantity - Math.max(1, Math.round(odds.expected)));
    const breakWildPenalty = (face === 1 && wildOnes && !onesBroken && odds.myMatches < 2) ? 16 : 0;

    // Reward high survival probability, strong own matches, and conservative increments
    let score = odds.pAtLeast * 110 + odds.myMatches * 9 - jumpPenalty - distFromExpected * 8 - breakWildPenalty;

    // Slight calculated bluff willingness when opening or raising tightly
    if (!currentBid && quantity === Math.max(1, Math.floor(odds.expected))) {
      score += 12;
    }

    return {
      action: { type: 'bid', side, quantity, face },
      score,
    };
  });

  return pickWeightedByDifficulty(scoredBids, level, rng);
}

// ============================================================================
// 5. Roulette
// ============================================================================

const RL_EVEN_BETS = ['red', 'black', 'odd', 'even', 'low', 'high'];
const RL_DOZEN_BETS = ['dozen1', 'dozen2', 'dozen3'];

function clampBetAmount(raw, chips, minUnit = 10) {
  if (chips <= 0) return 0;
  if (chips < minUnit) return chips;
  const rounded = Math.round(raw / 5) * 5;
  return Math.min(chips, Math.max(minUnit, Math.floor(rounded || minUnit)));
}

function chooseRouletteAction(state, side, level, rng, hasActiveHuman) {
  if (!state || state.winner !== null) return null;
  const resigned = state.resignedSides || [];
  if (resigned.includes(side)) return null;

  if (state.phase === 'round_end') {
    return hasActiveHuman ? null : { type: 'nextRound' };
  }

  if (state.phase !== 'bet') return null;
  if (state.betLocked?.[side] || state.statuses?.[side] === 'broke') return null;

  const myBets = state.bets?.[side] || [];
  const myChips = state.chips?.[side] ?? 0;

  // Lock once 2 bets placed, or after 1 bet when low on chips / satisfied
  if (myBets.length >= 2) {
    return { type: 'lockBet', side };
  }
  if (myBets.length >= 1) {
    if (myChips < 10) return { type: 'lockBet', side };
    const wantSecond = level === 'easy'
      ? rng() < 0.45
      : (level === 'medium' ? rng() < 0.35 : myChips >= 100 && rng() < 0.25);
    if (!wantSecond) {
      return { type: 'lockBet', side };
    }
  }

  if (myChips <= 0) return null;

  const active = getActiveSides(state.playerCount, resigned);
  const oppChips = active.filter((s) => s !== side).map((s) => state.chips?.[s] ?? 0);
  const maxOpp = oppChips.length > 0 ? Math.max(...oppChips) : myChips;
  const totalRounds = state.options?.totalRounds || 0;
  const roundsLeft = totalRounds > 0 ? Math.max(1, totalRounds - (state.round || 1) + 1) : 99;
  const deficit = maxOpp - myChips;

  const existingKeys = new Set(myBets.map((b) => `${b.type}:${b.number ?? ''}`));
  const pickFresh = (types) => {
    const avail = types.filter((t) => !existingKeys.has(`${t}:`));
    return pickRandom(avail.length > 0 ? avail : types, rng);
  };

  let betType;
  let number;
  let rawAmount;

  if (level === 'hard') {
    if (oppChips.length > 0 && myChips > maxOpp) {
      // Leading: protect lead with small, low-variance even-money bet
      betType = pickFresh(RL_EVEN_BETS);
      rawAmount = myChips * (roundsLeft <= 2 ? 0.05 : 0.08);
    } else if (totalRounds > 0 && roundsLeft <= 2 && deficit > 0) {
      // Trailing late in fixed rounds: take calculated swing sized to catch up
      if (deficit > myChips * 1.8) {
        betType = 'straight';
        number = Math.floor(rng() * 37);
        rawAmount = Math.min(myChips * 0.25, Math.max(10, Math.ceil(deficit / 35)));
      } else if (deficit > myChips * 0.7) {
        betType = pickFresh(RL_DOZEN_BETS);
        rawAmount = Math.min(myChips * 0.5, Math.ceil(deficit / 2));
      } else {
        betType = pickFresh(RL_EVEN_BETS);
        rawAmount = Math.min(myChips * 0.45, deficit + 20);
      }
    } else {
      // Balanced bankroll discipline
      betType = rng() < 0.75 ? pickFresh(RL_EVEN_BETS) : pickFresh(RL_DOZEN_BETS);
      rawAmount = myChips * (0.08 + rng() * 0.06);
    }
  } else if (level === 'medium') {
    betType = rng() < 0.68 ? pickFresh(RL_EVEN_BETS) : pickFresh(RL_DOZEN_BETS);
    rawAmount = myChips * (0.1 + rng() * 0.1);
  } else {
    // Easy: fun mix of outside, dozen, and inside straight/green bets
    const roll = rng();
    if (roll < 0.45) {
      betType = pickFresh(RL_EVEN_BETS);
    } else if (roll < 0.75) {
      betType = pickFresh(RL_DOZEN_BETS);
    } else if (roll < 0.92) {
      betType = 'straight';
      number = Math.floor(rng() * 37);
    } else {
      betType = existingKeys.has('green:') ? pickFresh(RL_EVEN_BETS) : 'green';
    }
    rawAmount = myChips * (0.1 + rng() * 0.25);
  }

  // Ensure a 2nd bet never duplicates an existing entry (guarantees myBets.length grows to 2)
  if (myBets.length >= 1 && existingKeys.has(`${betType}:${number ?? ''}`)) {
    if (betType === 'straight') {
      number = ((number ?? 0) + 1) % 37;
    } else {
      betType = pickFresh([...RL_EVEN_BETS, ...RL_DOZEN_BETS]);
    }
  }

  const amount = Math.min(myChips, Math.max(1, Math.floor(clampBetAmount(rawAmount, myChips, 10))));
  const action = { type: 'placeBet', side, betType, amount };
  if (betType === 'straight') {
    action.number = number ?? Math.floor(rng() * 37);
  }
  return action;
}

// ============================================================================
// 6. Blackjack (Full Basic Strategy on Hard)
// ============================================================================

function getDealerUpValue(dealerHand) {
  const up = dealerHand?.[0];
  if (!up || up.hidden) return 10;
  const r = Number(up.rank) || 10;
  if (r === 1) return 11;
  return r >= 10 ? 10 : r;
}

function chooseBlackjackHardPlay(myHand, myEval, dealerUp, canDouble, enableFiveCard) {
  const { total, isSoft } = myEval;

  // Five-Card Charlie bonus awareness on 4-card hands
  if (enableFiveCard && myHand.length === 4 && total <= 16) {
    if (isSoft || total <= 15 || dealerUp >= 7) {
      return 'hit';
    }
  }

  if (isSoft) {
    if (total >= 19) return 'stand';
    if (total === 18) {
      if (dealerUp >= 3 && dealerUp <= 6) return canDouble ? 'double' : 'stand';
      if (dealerUp === 2 || dealerUp === 7 || dealerUp === 8) return 'stand';
      return 'hit';
    }
    if (total === 17) {
      return (dealerUp >= 3 && dealerUp <= 6 && canDouble) ? 'double' : 'hit';
    }
    if (total === 15 || total === 16) {
      return (dealerUp >= 4 && dealerUp <= 6 && canDouble) ? 'double' : 'hit';
    }
    if (total === 13 || total === 14) {
      return (dealerUp >= 5 && dealerUp <= 6 && canDouble) ? 'double' : 'hit';
    }
    return 'hit';
  }

  // Hard hand basic strategy
  if (total >= 17) return 'stand';
  if (total >= 13 && total <= 16) {
    return (dealerUp >= 2 && dealerUp <= 6) ? 'stand' : 'hit';
  }
  if (total === 12) {
    return (dealerUp >= 4 && dealerUp <= 6) ? 'stand' : 'hit';
  }
  if (total === 11) {
    return canDouble ? 'double' : 'hit';
  }
  if (total === 10) {
    return (dealerUp >= 2 && dealerUp <= 9 && canDouble) ? 'double' : 'hit';
  }
  if (total === 9) {
    return (dealerUp >= 3 && dealerUp <= 6 && canDouble) ? 'double' : 'hit';
  }
  return 'hit';
}

function chooseBlackjackAction(state, side, level, rng, hasActiveHuman) {
  if (!state || state.winner !== null) return null;
  const resigned = state.resignedSides || [];
  if (resigned.includes(side)) return null;

  if (state.phase === 'round_end') {
    return hasActiveHuman ? null : { type: 'nextRound' };
  }

  if (state.phase === 'bet') {
    if (state.betLocked?.[side] || state.statuses?.[side] === 'broke') return null;
    const myChips = state.chips?.[side] ?? 0;
    if (myChips <= 0) return null;

    if (myChips < 10) {
      return { type: 'bet', side, amount: myChips };
    }

    const active = getActiveSides(state.playerCount, resigned);
    const oppChips = active.filter((s) => s !== side).map((s) => state.chips?.[s] ?? 0);
    const maxOpp = oppChips.length > 0 ? Math.max(...oppChips) : myChips;
    const totalRounds = state.options?.totalRounds || 0;
    const roundsLeft = totalRounds > 0 ? Math.max(1, totalRounds - (state.round || 1) + 1) : 99;
    const deficit = maxOpp - myChips;

    let rawAmount;
    if (level === 'hard') {
      if (oppChips.length > 0 && myChips > maxOpp && roundsLeft <= 2) {
        rawAmount = myChips * 0.06;
      } else if (totalRounds > 0 && roundsLeft <= 2 && deficit > 0) {
        rawAmount = Math.min(myChips * 0.5, deficit + 25);
      } else {
        rawAmount = myChips * (0.08 + rng() * 0.05);
      }
    } else if (level === 'medium') {
      rawAmount = myChips * (0.1 + rng() * 0.08);
    } else {
      rawAmount = myChips * (0.1 + rng() * 0.22);
    }

    const amount = clampBetAmount(rawAmount, myChips, 10);
    return { type: 'bet', side, amount };
  }

  if (state.phase !== 'play') return null;
  if (state.turn !== side || state.statuses?.[side] !== 'playing') return null;

  const myHand = state.hands?.[side] || [];
  const myEval = state.handEvals?.[side] || { total: 0, isSoft: false };
  const dealerUp = getDealerUpValue(state.dealerHand);
  const myBet = state.bets?.[side] ?? 0;
  const myChips = state.chips?.[side] ?? 0;
  const canDouble = myHand.length === 2 && myBet > 0 && myChips >= myBet;

  let move;
  if (level === 'hard') {
    move = chooseBlackjackHardPlay(
      myHand,
      myEval,
      dealerUp,
      canDouble,
      Boolean(state.options?.enableFiveCardCharlie),
    );
  } else if (level === 'medium') {
    if (myEval.isSoft) {
      move = myEval.total >= 18 ? 'stand' : 'hit';
    } else if (myEval.total >= 17) {
      move = 'stand';
    } else if (myEval.total >= 13 && myEval.total <= 16) {
      move = dealerUp >= 2 && dealerUp <= 6 ? 'stand' : 'hit';
    } else if (myEval.total === 12) {
      move = dealerUp >= 4 && dealerUp <= 6 ? 'stand' : 'hit';
    } else if (myEval.total === 11 && canDouble && rng() < 0.5) {
      move = 'double';
    } else {
      move = 'hit';
    }
  } else {
    // Easy: naive hit-below-16 with slight randomness
    if (myEval.total >= 18) {
      move = 'stand';
    } else if (myEval.total <= 11) {
      move = canDouble && myEval.total >= 10 && rng() < 0.2 ? 'double' : 'hit';
    } else if (myEval.total < 16) {
      move = rng() < 0.82 ? 'hit' : 'stand';
    } else {
      move = rng() < 0.22 ? 'hit' : 'stand';
    }
  }

  return { type: move, side };
}

// ============================================================================
// Public Dispatcher
// ============================================================================

export function chooseAction({
  gameId,
  model,
  state,
  side,
  difficulty = 'medium',
  rng = Math.random,
  hasActiveHuman = true,
}) {
  const effectiveState = state || (model && typeof model.getPublicStateFor === 'function'
    ? model.getPublicStateFor(side)
    : null);
  if (!effectiveState || effectiveState.winner !== null) return null;

  const level = normalizeDifficulty(difficulty);

  switch (gameId) {
    case 'last-card':
      return chooseLastCardAction(effectiveState, side, level, rng);
    case 'pepper-row':
      return choosePepperRowAction(effectiveState, side, level, rng);
    case 'yacht-dice':
      return chooseYachtDiceAction(effectiveState, side, level, rng);
    case 'liars-dice':
      return chooseLiarsDiceAction(effectiveState, side, level, rng, hasActiveHuman);
    case 'roulette':
      return chooseRouletteAction(effectiveState, side, level, rng, hasActiveHuman);
    case 'blackjack':
      return chooseBlackjackAction(effectiveState, side, level, rng, hasActiveHuman);
    default:
      return null;
  }
}
