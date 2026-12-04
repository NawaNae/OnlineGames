import {
  normalizeDifficulty,
  pickWeightedByDifficulty,
  nowMs,
} from './aiCore.js';
import {
  getBigTwoCardStrength,
  getBigTwoRankStrength,
  evaluateBigTwoHand,
  canBeatBigTwo,
} from '../../games/big-two/BigTwoModel.js';
import {
  getPlayableCards,
  isCardPlayableOnLanes,
  SEVENS_SUITS,
} from '../../games/sevens/SevensModel.js';
import {
  canCardsMatch,
  getCardRedPoints,
} from '../../games/jian-hong-dian/JianHongDianModel.js';
import {
  evaluateYaku,
} from '../../games/hanafuda/HanafudaModel.js';

// ---------------------------------------------------------------------------
// 1. BIG TWO (大老二)
// ---------------------------------------------------------------------------

const BIG_TWO_STRAIGHT_WINDOWS = Object.freeze([
  [1, 2, 3, 4, 5],
  [2, 3, 4, 5, 6],
  [3, 4, 5, 6, 7],
  [4, 5, 6, 7, 8],
  [5, 6, 7, 8, 9],
  [6, 7, 8, 9, 10],
  [7, 8, 9, 10, 11],
  [8, 9, 10, 11, 12],
  [9, 10, 11, 12, 13],
  [1, 10, 11, 12, 13],
]);

function generateAllBigTwoPlays(hand, { mustIncludeStarter, starterCardId, tableCombo }) {
  const plays = [];
  const byRank = new Map();
  for (const card of hand) {
    if (!byRank.has(card.rank)) byRank.set(card.rank, []);
    byRank.get(card.rank).push(card);
  }

  const pushIfLegal = (cards) => {
    if (mustIncludeStarter && !cards.some((c) => c.id === starterCardId)) return;
    const combo = evaluateBigTwoHand(cards);
    if (!combo) return;
    if (tableCombo && !canBeatBigTwo(combo, tableCombo)) return;
    plays.push({
      cards,
      cardIds: cards.map((c) => c.id),
      combo,
    });
  };

  // Singles
  if (!tableCombo || tableCombo.type === 'single') {
    for (const card of hand) {
      pushIfLegal([card]);
    }
  }

  // Pairs
  if (!tableCombo || tableCombo.type === 'pair') {
    for (const group of byRank.values()) {
      for (let i = 0; i < group.length; i += 1) {
        for (let j = i + 1; j < group.length; j += 1) {
          pushIfLegal([group[i], group[j]]);
        }
      }
    }
  }

  // 5-card combos (monsters can beat singles/pairs too, so always check 5-card if hand >= 5)
  if (hand.length >= 5) {
    const needNonMonster5 = !tableCombo
      || tableCombo.type === 'straight'
      || tableCombo.type === 'full_house';

    // Four-of-a-kind (+1 kicker) — monsterTier 1
    for (const [rank, group] of byRank.entries()) {
      if (group.length === 4) {
        for (const kicker of hand) {
          if (kicker.rank === rank) continue;
          pushIfLegal([...group, kicker]);
        }
      }
    }

    // Full houses (only needed on free lead or when table is full_house)
    if (!tableCombo || tableCombo.type === 'full_house') {
      const tripleSets = [];
      const pairSets = [];
      for (const [rank, group] of byRank.entries()) {
        if (group.length >= 3) {
          for (let i = 0; i < group.length; i += 1) {
            for (let j = i + 1; j < group.length; j += 1) {
              for (let k = j + 1; k < group.length; k += 1) {
                tripleSets.push({ rank, cards: [group[i], group[j], group[k]] });
              }
            }
          }
        }
        if (group.length >= 2) {
          for (let i = 0; i < group.length; i += 1) {
            for (let j = i + 1; j < group.length; j += 1) {
              pairSets.push({ rank, cards: [group[i], group[j]] });
            }
          }
        }
      }
      for (const t of tripleSets) {
        for (const p of pairSets) {
          if (t.rank === p.rank) continue;
          pushIfLegal([...t.cards, ...p.cards]);
        }
      }
    }

    // Straights & Straight Flushes (straight flush is monsterTier 2, so always check flushes!)
    const allowRegularStraight = needNonMonster5 && (!tableCombo || tableCombo.type === 'straight');
    for (const win of BIG_TWO_STRAIGHT_WINDOWS) {
      const buckets = win.map((r) => byRank.get(r));
      if (buckets.some((b) => !b || b.length === 0)) continue;

      if (allowRegularStraight) {
        for (const c0 of buckets[0]) {
          for (const c1 of buckets[1]) {
            for (const c2 of buckets[2]) {
              for (const c3 of buckets[3]) {
                for (const c4 of buckets[4]) {
                  pushIfLegal([c0, c1, c2, c3, c4]);
                }
              }
            }
          }
        }
      } else {
        // Only straight flushes can beat non-straight table plays
        for (const suit of ['clubs', 'diamonds', 'hearts', 'spades']) {
          const suited = buckets.map((b) => b.find((c) => c.suit === suit));
          if (suited.every(Boolean)) {
            pushIfLegal(suited);
          }
        }
      }
    }
  }

  return plays;
}

function getBigTwoHandStructure(hand) {
  const rankCounts = new Map();
  for (const c of hand) {
    rankCounts.set(c.rank, (rankCounts.get(c.rank) || 0) + 1);
  }
  const hasStraightRanks = new Set();
  if (hand.length >= 5) {
    for (const win of BIG_TWO_STRAIGHT_WINDOWS) {
      if (win.every((r) => (rankCounts.get(r) || 0) >= 1)) {
        for (const r of win) hasStraightRanks.add(r);
      }
    }
  }
  return { rankCounts, hasStraightRanks };
}

function scoreBigTwoRemaining(remHand) {
  if (remHand.length === 0) return 50000;
  const rankCounts = new Map();
  let highControl = 0;
  for (const c of remHand) {
    rankCounts.set(c.rank, (rankCounts.get(c.rank) || 0) + 1);
    const rs = getBigTwoRankStrength(c.rank);
    if (c.rank === 2) highControl += 18;
    else if (c.rank === 1) highControl += 10;
    else if (rs >= 9) highControl += 4;
  }
  let orphanLowSingles = 0;
  for (const [rank, count] of rankCounts.entries()) {
    if (count === 1 && getBigTwoRankStrength(rank) <= 6) {
      orphanLowSingles += 1;
    }
  }
  return -remHand.length * 9 + highControl - orphanLowSingles * 6;
}

function chooseBigTwoAction(state, side, difficulty, rng) {
  if (state.winner !== null || state.turn !== side) return null;
  const hand = (state.hands?.[side] || []).filter((c) => c && !c.hidden);
  if (hand.length === 0) return null;

  const level = normalizeDifficulty(difficulty);
  const isFreeLead = !state.tablePlay || state.tablePlay.side === side;
  const mustIncludeStarter = Boolean(state.mustIncludeStarter && state.starterCardId);
  const tableCombo = isFreeLead ? null : state.tablePlay.combo;

  const legalPlays = generateAllBigTwoPlays(hand, {
    mustIncludeStarter,
    starterCardId: state.starterCardId,
    tableCombo,
  });

  if (legalPlays.length === 0) {
    return isFreeLead || mustIncludeStarter ? null : { type: 'pass', side };
  }

  // Opponent pressure
  const resigned = new Set(state.resignedSides || []);
  const oppCounts = [];
  for (let s = 0; s < (state.playerCount || 2); s += 1) {
    if (s !== side && !resigned.has(s)) {
      oppCounts.push(state.handCounts?.[s] ?? 13);
    }
  }
  const minOppCount = oppCounts.length > 0 ? Math.min(...oppCounts) : 13;
  const leaderCount = state.tablePlay ? (state.handCounts?.[state.tablePlay.side] ?? 13) : 13;
  const { rankCounts, hasStraightRanks } = getBigTwoHandStructure(hand);

  const scored = [];
  const start = nowMs();

  for (const play of legalPlays) {
    const { cards, cardIds, combo } = play;
    const action = { type: 'play', side, cardIds };

    // Immediate win!
    if (cards.length === hand.length) {
      scored.push({ action, score: 100000 });
      continue;
    }

    const usedSet = new Set(cardIds);
    const remHand = hand.filter((c) => !usedSet.has(c.id));
    let score = 0;

    const avgCardStr = cards.reduce((sum, c) => sum + getBigTwoCardStrength(c), 0) / cards.length;
    const twosSpent = cards.filter((c) => c.rank === 2).length;
    const acesSpent = cards.filter((c) => c.rank === 1).length;
    const isMonster = combo.monsterTier > 0;

    // Breaking penalty when playing partial rank groups
    let breakPenalty = 0;
    if (combo.type === 'single') {
      const rc = rankCounts.get(cards[0].rank) || 1;
      if (rc === 2) breakPenalty += 16;
      else if (rc === 3) breakPenalty += 26;
      else if (rc === 4) breakPenalty += 52;
      if (hasStraightRanks.has(cards[0].rank) && hand.length >= 6) breakPenalty += 6;
    } else if (combo.type === 'pair') {
      const rc = rankCounts.get(cards[0].rank) || 2;
      if (rc === 3) breakPenalty += 18;
      else if (rc === 4) breakPenalty += 48;
    } else if (combo.type === 'four_of_a_kind') {
      const kicker = cards.find((c) => (rankCounts.get(c.rank) || 0) < 4);
      if (kicker) {
        const krc = rankCounts.get(kicker.rank) || 1;
        if (krc >= 2) breakPenalty += 14;
        breakPenalty += getBigTwoRankStrength(kicker.rank) * 1.4;
      }
    }

    if (isFreeLead) {
      // Shed multi-card combos first, keep high cards, guard against low-card opponents
      if (cards.length === 5) {
        score += isMonster ? (hand.length <= 7 ? 52 : 12) : 64;
        score -= avgCardStr * 0.55;
        if (combo.type === 'full_house') {
          // Prefer low pair as attachment in full house
          const pairCards = cards.filter((c) => cards.filter((x) => x.rank === c.rank).length === 2);
          if (pairCards[0]) score -= getBigTwoRankStrength(pairCards[0].rank) * 1.2;
        }
      } else if (combo.type === 'pair') {
        score += 36 - avgCardStr * 0.7;
        if (minOppCount === 1) score += 45;
      } else {
        // Single lead
        if (minOppCount === 1) {
          // Never feed a weak single to a 1-card opponent! Lead high single to keep control.
          score += avgCardStr * 1.25 - 10;
        } else if (minOppCount === 2) {
          score += 12 - avgCardStr * 0.25;
        } else {
          score += 18 - avgCardStr * 0.95;
        }
      }

      if (minOppCount === 1 && cards.length >= 2) score += 35;
      if (hand.length > 4 && minOppCount > 2) {
        score -= twosSpent * 24 + acesSpent * 10;
      }
      score -= breakPenalty;
      score += scoreBigTwoRemaining(remHand) * 0.35;
    } else {
      // Following an opponent's tablePlay
      score += 32 + cards.length * 9;
      score -= avgCardStr * 0.95;
      score -= breakPenalty;

      if (hand.length > 3 && minOppCount > 2) {
        score -= twosSpent * 22 + acesSpent * 9;
      }

      if (isMonster) {
        const tableIsBig = tableCombo.key >= 44 || tableCombo.type === 'full_house' || tableCombo.monsterTier > 0;
        if (minOppCount <= 2 || leaderCount <= 3 || tableIsBig || remHand.length <= 2) {
          score += 24;
        } else {
          score -= 58;
        }
      }

      // Urgency to stop an opponent about to win
      if (leaderCount === 1) score += 95;
      else if (leaderCount === 2) score += 52;
      else if (minOppCount <= 2) score += 38;

      // Closing power if we leave <= 2 cards
      if (remHand.length <= 2) score += 32;
      score += scoreBigTwoRemaining(remHand) * 0.3;
    }

    scored.push({ action, score });
    if (scored.length >= 120 && nowMs() - start > 60) break;
  }

  // Consider strategic pass when following
  if (!isFreeLead && !mustIncludeStarter) {
    let passScore = 10;
    if (hand.length >= 7 && minOppCount >= 4) passScore += 10;
    if (leaderCount === 1) passScore -= 95;
    else if (leaderCount === 2) passScore -= 55;
    else if (minOppCount <= 2) passScore -= 35;
    if (hand.length <= 3) passScore -= 25;
    if (level === 'easy') passScore -= 12; // easy bots pass less strategically
    scored.push({ action: { type: 'pass', side }, score: passScore });
  }

  return pickWeightedByDifficulty(scored, level, rng);
}

// ---------------------------------------------------------------------------
// 2. SEVENS (排七 / 接龍)
// ---------------------------------------------------------------------------

function isSevensCardAlreadyDoomed(card, coveredInSuit) {
  if (!coveredInSuit || coveredInSuit.length === 0) return false;
  if (card.rank === 7) return false;
  for (const cov of coveredInSuit) {
    if (cov.rank === 7) return true;
    if (card.rank < 7 && cov.rank > card.rank && cov.rank < 7) return true;
    if (card.rank > 7 && cov.rank < card.rank && cov.rank > 7) return true;
  }
  return false;
}

function computeTrappedPenaltyIfCovered(card, hand) {
  let trapped = 0;
  for (const other of hand) {
    if (other.id === card.id || other.suit !== card.suit) continue;
    if (card.rank === 7) {
      trapped += other.rank;
    } else if (card.rank < 7 && other.rank < card.rank) {
      trapped += other.rank;
    } else if (card.rank > 7 && other.rank > card.rank) {
      trapped += other.rank;
    }
  }
  return trapped;
}

function chooseSevensAction(state, side, difficulty, rng) {
  if (state.winner !== null || state.turn !== side) return null;
  const hand = (state.hands?.[side] || []).filter((c) => c && !c.hidden);
  if (hand.length === 0) return null;

  const level = normalizeDifficulty(difficulty);
  const lanes = state.lanes || {};
  const playable = getPlayableCards(hand, lanes, Boolean(state.isFirstMove));

  if (playable.length === 1) {
    return { type: 'play', side, cardId: playable[0].id };
  }

  if (playable.length > 1) {
    const scored = playable.map((card) => {
      const sameSuit = hand.filter((c) => c.suit === card.suit && c.id !== card.id);
      const nextLane = lanes[card.suit]
        ? {
            low: Math.min(lanes[card.suit].low, card.rank),
            high: Math.max(lanes[card.suit].high, card.rank),
          }
        : { low: 7, high: 7 };
      const nextLanes = { ...lanes, [card.suit]: nextLane };
      const unlocksImmediate = sameSuit.some((c) => isCardPlayableOnLanes(c, nextLanes, false));
      let score = 0;

      if (card.rank === 7) {
        const lowCards = sameSuit.filter((c) => c.rank < 7);
        const highCards = sameSuit.filter((c) => c.rank > 7);
        const penaltyWeight = sameSuit.reduce((s, c) => s + c.rank, 0);
        if (sameSuit.length === 0) {
          // Opening a suit we have zero cards in only helps opponents
          score -= 32;
        } else {
          score += penaltyWeight * 1.6 + sameSuit.length * 7;
          if (unlocksImmediate) score += 16;
          if (highCards.some((c) => c.rank >= 11)) score += 14;
          if (lowCards.some((c) => c.rank <= 2)) score += 10;
        }
      } else if (card.rank < 7) {
        const deeper = sameSuit.filter((c) => c.rank < card.rank);
        if (card.rank === 1) {
          // Terminal Ace: sheds card without opening anything for opponents!
          score += 34;
        } else if (deeper.length > 0) {
          const deeperSum = deeper.reduce((s, c) => s + c.rank, 0);
          const minRank = Math.min(...deeper.map((c) => c.rank));
          score += 20 + deeperSum * 2.2 + deeper.length * 8 + (unlocksImmediate ? 18 : 0) + (7 - minRank) * 2.5;
        } else {
          // Holding this card blocks opponents from playing 1..(rank-1)!
          score -= (card.rank - 1) * 14;
        }
      } else {
        // card.rank > 7
        const deeper = sameSuit.filter((c) => c.rank > card.rank);
        if (card.rank === 13) {
          // Terminal King: sheds 13-point hazard and unlocks nothing!
          score += 46;
        } else if (deeper.length > 0) {
          const deeperSum = deeper.reduce((s, c) => s + c.rank, 0);
          const maxRank = Math.max(...deeper.map((c) => c.rank));
          score += 24 + deeperSum * 2.0 + deeper.length * 8 + (unlocksImmediate ? 22 : 0) + (maxRank - 7) * 3.0;
        } else {
          // Holding this card blocks opponents' highest-penalty cards (rank+1..K)!
          score -= (13 - card.rank) * 18;
        }
      }

      // Slight preference to shed higher-rank playable cards on ties
      score += card.rank * 0.4;
      return { action: { type: 'play', side, cardId: card.id }, score };
    });

    return pickWeightedByDifficulty(scored, level, rng);
  }

  // No playable cards -> MUST cover 1 card (penalty = card.rank!)
  const myCovered = (state.covered?.[side] || []).filter((c) => c && !c.hidden);
  const coveredBySuit = new Map(SEVENS_SUITS.map((s) => [s, []]));
  for (const c of myCovered) {
    if (coveredBySuit.has(c.suit)) coveredBySuit.get(c.suit).push(c);
  }

  const scoredCovers = hand.map((card) => {
    const doomed = isSevensCardAlreadyDoomed(card, coveredBySuit.get(card.suit));
    const trappedPenalty = doomed ? 0 : computeTrappedPenaltyIfCovered(card, hand);
    const lane = lanes[card.suit];

    // Distance from current lane edge (cards far from opening are slightly better cover targets on ties)
    let distFromLane = 0;
    if (!lane) {
      distFromLane = Math.abs(card.rank - 7) + 2;
    } else if (card.rank < lane.low) {
      distFromLane = lane.low - card.rank;
    } else if (card.rank > lane.high) {
      distFromLane = card.rank - lane.high;
    }

    let effectiveCost = card.rank + trappedPenalty * 0.85;
    if (doomed) {
      // Already permanently unplayable — covering now avoids killing a live card
      effectiveCost = card.rank * 0.45;
    }
    const sevenPenalty = card.rank === 7 ? 24 : 0;
    const score = -effectiveCost * 12 - sevenPenalty + distFromLane * 0.35;
    return { action: { type: 'cover', side, cardId: card.id }, score };
  });

  return pickWeightedByDifficulty(scoredCovers, level, rng);
}

// ---------------------------------------------------------------------------
// 3. JIAN HONG DIAN (撿紅點)
// ---------------------------------------------------------------------------

function getJhdComplementRank(rank) {
  return rank >= 10 ? rank : 10 - rank;
}

function buildJhdSeenSet(state, side) {
  const seen = new Set();
  for (const c of state.hands?.[side] || []) {
    if (c && !c.hidden && c.id) seen.add(c.id);
  }
  for (const c of state.field || []) {
    if (c && c.id) seen.add(c.id);
  }
  for (const cap of state.captured || []) {
    for (const c of cap || []) {
      if (c && c.id) seen.add(c.id);
    }
  }
  if (state.pendingCard?.id) seen.add(state.pendingCard.id);
  return seen;
}

function estimateJhdUnseenComplementThreat(rank, seen) {
  const compRank = getJhdComplementRank(rank);
  const suits = ['clubs', 'diamonds', 'hearts', 'spades'];
  let unseenTotal = 0;
  let unseenRedPts = 0;
  for (const suit of suits) {
    const id = `${suit}-${compRank}`;
    if (!seen.has(id)) {
      unseenTotal += 1;
      unseenRedPts += getCardRedPoints({ id, suit, rank: compRank });
    }
  }
  return { unseenTotal, unseenRedPts };
}

function chooseJianHongDianAction(state, side, difficulty, rng) {
  if (state.winner !== null || state.turn !== side) return null;
  const level = normalizeDifficulty(difficulty);

  if (state.phase === 'choose_hand_match' || state.phase === 'choose_deck_match') {
    const fieldMap = new Map((state.field || []).map((c) => [c.id, c]));
    const candidates = (state.matchCandidates || [])
      .map((id) => fieldMap.get(id))
      .filter(Boolean);
    if (candidates.length === 0) return null;

    const scored = candidates.map((fc) => ({
      action: { type: 'chooseMatch', side, fieldCardId: fc.id },
      score: getCardRedPoints(fc) * 20 + (fc.suit === 'hearts' ? 0.1 : 0),
    }));
    return pickWeightedByDifficulty(scored, level, rng);
  }

  if (state.phase !== 'play_hand') return null;
  const hand = (state.hands?.[side] || []).filter((c) => c && !c.hidden);
  if (hand.length === 0) return null;

  const field = state.field || [];
  const seen = buildJhdSeenSet(state, side);

  const scored = hand.map((card) => {
    const matches = field.filter((fc) => canCardsMatch(card, fc));
    const cardPts = getCardRedPoints(card);

    if (matches.length > 0) {
      let bestTargetPts = -1;
      let bestTarget = matches[0];
      for (const fc of matches) {
        const pts = getCardRedPoints(fc);
        if (pts > bestTargetPts) {
          bestTargetPts = pts;
          bestTarget = fc;
        }
      }
      const immediatePts = cardPts + bestTargetPts;
      let score = 120 + immediatePts * 14;

      // On medium/hard, clearing a dangerous card (e.g. a 9 when Red A is unseen) adds defensive bonus
      if (level !== 'easy') {
        const { unseenRedPts } = estimateJhdUnseenComplementThreat(bestTarget.rank, seen);
        score += unseenRedPts * 0.45;
      }
      return { action: { type: 'playCard', side, cardId: card.id }, score };
    }

    // Discarding onto field — prefer black cards / safe cards whose high-point complements are gone
    const { unseenTotal, unseenRedPts } = estimateJhdUnseenComplementThreat(card.rank, seen);
    const dangerWeight = level === 'hard' ? 1.8 : (level === 'medium' ? 1.1 : 0.4);
    let danger = 0;
    if (unseenTotal > 0) {
      danger = cardPts * (1.2 + 0.35 * unseenTotal) + unseenRedPts * 0.75;
    }
    const duplicateOnField = field.some((fc) => fc.rank === card.rank);
    const score = -cardPts * 12 - danger * dangerWeight + (duplicateOnField && cardPts === 0 ? 4 : 0);
    return { action: { type: 'playCard', side, cardId: card.id }, score };
  });

  return pickWeightedByDifficulty(scored, level, rng);
}

// ---------------------------------------------------------------------------
// 4. HANAFUDA KOI-KOI (花札 來來)
// ---------------------------------------------------------------------------

const HANAFUDA_INO_IDS = new Set(['6-1', '7-1', '10-1']);
const HANAFUDA_RED_RIBBON_IDS = new Set(['1-2', '2-2', '3-2']);
const HANAFUDA_BLUE_RIBBON_IDS = new Set(['6-2', '9-2', '10-2']);

function analyzeHanafudaProgress(capturedCards = []) {
  const ids = new Set();
  let brightCount = 0;
  let nonRainBrightCount = 0;
  let hasRain = false;
  let animalCount = 0;
  let ribbonCount = 0;
  let chaffCount = 0;
  let inoCount = 0;
  let redRibbonCount = 0;
  let blueRibbonCount = 0;

  for (const c of capturedCards) {
    ids.add(c.id);
    if (c.type === 'bright') {
      brightCount += 1;
      if (c.id === '11-1') hasRain = true;
      else nonRainBrightCount += 1;
    } else if (c.type === 'animal') {
      animalCount += 1;
    } else if (c.type === 'ribbon') {
      ribbonCount += 1;
    } else if (c.type === 'chaff') {
      chaffCount += 1;
    }
    if (HANAFUDA_INO_IDS.has(c.id)) inoCount += 1;
    if (HANAFUDA_RED_RIBBON_IDS.has(c.id)) redRibbonCount += 1;
    if (HANAFUDA_BLUE_RIBBON_IDS.has(c.id)) blueRibbonCount += 1;
  }

  return {
    ids,
    brightCount,
    nonRainBrightCount,
    hasRain,
    animalCount,
    ribbonCount,
    chaffCount,
    inoCount,
    redRibbonCount,
    blueRibbonCount,
    hasSake: ids.has('9-1'),
    hasCurtain: ids.has('3-1'),
    hasMoon: ids.has('8-1'),
    yakuPts: evaluateYaku(capturedCards).totalPoints,
  };
}

function hanafudaCardValue(card, myProg, oppProg) {
  let val = 3;
  if (card.id === '9-1') val = 26;
  else if (card.id === '3-1' || card.id === '8-1') val = 24;
  else if (card.id === '1-1' || card.id === '12-1') val = 20;
  else if (card.id === '11-1') val = 14;
  else if (HANAFUDA_INO_IDS.has(card.id)) val = 13;
  else if (HANAFUDA_RED_RIBBON_IDS.has(card.id) || HANAFUDA_BLUE_RIBBON_IDS.has(card.id)) val = 11;
  else if (card.type === 'animal') val = 7;
  else if (card.type === 'ribbon') val = 6;

  // Self yaku synergy
  if (card.id === '9-1') {
    if (myProg.hasCurtain) val += 30;
    if (myProg.hasMoon) val += 30;
  }
  if ((card.id === '3-1' || card.id === '8-1') && myProg.hasSake) val += 32;

  if (card.type === 'bright') {
    if (myProg.nonRainBrightCount >= 2 && card.id !== '11-1') val += 26;
    else if (myProg.brightCount >= 3) val += 24;
    else if (myProg.brightCount >= 1) val += 8;
  }
  if (HANAFUDA_INO_IDS.has(card.id) && oppProg.inoCount === 0) {
    if (myProg.inoCount === 2) val += 26;
    else if (myProg.inoCount === 1) val += 8;
  }
  if (HANAFUDA_RED_RIBBON_IDS.has(card.id) && oppProg.redRibbonCount === 0) {
    if (myProg.redRibbonCount === 2) val += 26;
    else if (myProg.redRibbonCount === 1) val += 8;
  }
  if (HANAFUDA_BLUE_RIBBON_IDS.has(card.id) && oppProg.blueRibbonCount === 0) {
    if (myProg.blueRibbonCount === 2) val += 26;
    else if (myProg.blueRibbonCount === 1) val += 8;
  }
  if (card.type === 'animal') {
    if (myProg.animalCount >= 4) val += 10;
    else if (myProg.animalCount >= 3) val += 4;
  }
  if (card.type === 'ribbon') {
    if (myProg.ribbonCount >= 4) val += 10;
    else if (myProg.ribbonCount >= 3) val += 4;
  }
  if (card.type === 'chaff') {
    if (myProg.chaffCount >= 9) val += 10;
    else if (myProg.chaffCount >= 7) val += 5;
  }

  // Defensive blocking against opponent's near-complete yaku
  if (card.id === '9-1' && (oppProg.hasCurtain || oppProg.hasMoon)) val += 28;
  if ((card.id === '3-1' || card.id === '8-1') && oppProg.hasSake) val += 28;
  if (card.type === 'bright' && oppProg.brightCount >= 2) val += 22;
  if (HANAFUDA_INO_IDS.has(card.id) && myProg.inoCount === 0) {
    if (oppProg.inoCount === 2) val += 25;
    else if (oppProg.inoCount === 1) val += 6;
  }
  if (HANAFUDA_RED_RIBBON_IDS.has(card.id) && myProg.redRibbonCount === 0) {
    if (oppProg.redRibbonCount === 2) val += 25;
    else if (oppProg.redRibbonCount === 1) val += 6;
  }
  if (HANAFUDA_BLUE_RIBBON_IDS.has(card.id) && myProg.blueRibbonCount === 0) {
    if (oppProg.blueRibbonCount === 2) val += 25;
    else if (oppProg.blueRibbonCount === 1) val += 6;
  }
  if (card.type === 'animal' && oppProg.animalCount >= 4) val += 9;
  if (card.type === 'ribbon' && oppProg.ribbonCount >= 4) val += 9;
  if (card.type === 'chaff' && oppProg.chaffCount >= 8) val += 7;

  return val;
}

function estimateHanafudaThreat(oppProg, myProg) {
  let threat = 0;
  if (oppProg.yakuPts > 0) threat += 5;
  if (oppProg.hasSake && (!myProg.hasCurtain || !myProg.hasMoon)) threat += 3;
  if ((oppProg.hasCurtain || oppProg.hasMoon) && !myProg.hasSake) threat += 2.2;
  if (oppProg.nonRainBrightCount >= 2 && myProg.nonRainBrightCount <= 1) threat += 2.5;
  if (oppProg.inoCount === 2 && myProg.inoCount === 0) threat += 2.5;
  if (oppProg.redRibbonCount === 2 && myProg.redRibbonCount === 0) threat += 2.5;
  if (oppProg.blueRibbonCount === 2 && myProg.blueRibbonCount === 0) threat += 2.5;
  if (oppProg.animalCount >= 4) threat += 2;
  if (oppProg.ribbonCount >= 4) threat += 2;
  if (oppProg.chaffCount >= 8) threat += 1.8;
  return threat;
}

function chooseHanafudaAction(state, side, difficulty, rng) {
  if (state.winner !== null || state.turn !== side) return null;
  const level = normalizeDifficulty(difficulty);
  const opp = 1 - side;
  const myCaptured = state.captured?.[side] || [];
  const oppCaptured = state.captured?.[opp] || [];
  const myProg = analyzeHanafudaProgress(myCaptured);
  const oppProg = analyzeHanafudaProgress(oppCaptured);
  const field = state.field || [];

  // Phase 1: Koi-Koi decision
  if (state.phase === 'koikoi_choice') {
    const myPoints = state.yaku?.[side]?.totalPoints ?? myProg.yakuPts;
    const myHand = (state.hands?.[side] || []).filter((c) => c && !c.hidden);
    const myHandLen = myHand.length;
    const oppKoiKoi = (state.koikoiCount?.[opp] || 0) > 0;
    const oppThreat = estimateHanafudaThreat(oppProg, myProg);

    // Measure our immediate upside (matching high-value field cards or near-complete yaku)
    let myUpside = 0;
    for (const c of myHand) {
      const m = field.filter((fc) => fc.month === c.month);
      if (m.length > 0) {
        const gain = evaluateYaku([...myCaptured, c, m[0]]).totalPoints - myPoints;
        if (gain > 0) myUpside += 2;
        else if (m.some((fc) => fc.type === 'bright' || fc.id === '9-1')) myUpside += 1;
      }
    }
    if (myProg.hasSake && (!oppProg.hasCurtain || !oppProg.hasMoon)) myUpside += 1.5;
    if (myProg.inoCount === 2 && oppProg.inoCount === 0) myUpside += 1.5;
    if (myProg.redRibbonCount === 2 && oppProg.redRibbonCount === 0) myUpside += 1.5;
    if (myProg.blueRibbonCount === 2 && oppProg.blueRibbonCount === 0) myUpside += 1.5;

    if (level === 'hard') {
      if (myPoints >= 5 || oppKoiKoi || oppThreat >= 2.2 || myHandLen <= 1) {
        return { type: 'decision', choice: 'shobu' };
      }
      if (myHandLen >= 3 && myPoints <= 2 && oppThreat < 2.2) {
        return { type: 'decision', choice: 'koikoi' };
      }
      if (myHandLen >= 3 && myPoints <= 4 && oppThreat < 1.5 && myUpside >= 2) {
        return { type: 'decision', choice: 'koikoi' };
      }
      return { type: 'decision', choice: 'shobu' };
    }

    if (level === 'medium') {
      if (myPoints >= 5 || oppKoiKoi || oppThreat >= 3 || myHandLen <= 1) {
        return { type: 'decision', choice: 'shobu' };
      }
      const goKoi = myHandLen >= 3 && myPoints <= 2 ? rng() < 0.7 : rng() < 0.3;
      return { type: 'decision', choice: goKoi ? 'koikoi' : 'shobu' };
    }

    // easy
    if (myPoints >= 6 || myHandLen <= 1) return { type: 'decision', choice: 'shobu' };
    return { type: 'decision', choice: rng() < 0.45 ? 'koikoi' : 'shobu' };
  }

  // Phase 2: Choose between 2 matching field cards
  if (state.phase === 'choose_hand_match' || state.phase === 'choose_deck_match') {
    const pending = state.pendingCard;
    if (!pending) return null;
    const candidates = field.filter((c) => c.month === pending.month);
    if (candidates.length === 0) return null;

    const scored = candidates.map((fc) => {
      const yakuGain = evaluateYaku([...myCaptured, pending, fc]).totalPoints - myProg.yakuPts;
      const val = hanafudaCardValue(fc, myProg, oppProg);
      return {
        action: { type: 'chooseMatch', targetFieldId: fc.id },
        score: yakuGain * 45 + val,
      };
    });
    return pickWeightedByDifficulty(scored, level, rng);
  }

  // Phase 3: Play a card from hand
  if (state.phase !== 'play_hand') return null;
  const hand = (state.hands?.[side] || []).filter((c) => c && !c.hidden);
  if (hand.length === 0) return null;

  // Count how many cards of each month are already captured or in our hand (for discard safety)
  const capturedByMonth = new Map();
  for (const c of [...myCaptured, ...oppCaptured]) {
    capturedByMonth.set(c.month, (capturedByMonth.get(c.month) || 0) + 1);
  }
  const handByMonth = new Map();
  for (const c of hand) {
    handByMonth.set(c.month, (handByMonth.get(c.month) || 0) + 1);
  }

  const scored = [];
  for (const card of hand) {
    const matches = field.filter((fc) => fc.month === card.month);

    if (matches.length === 0) {
      const capM = capturedByMonth.get(card.month) || 0;
      const handM = handByMonth.get(card.month) || 0;
      const val = hanafudaCardValue(card, myProg, oppProg);
      let safetyBonus = 0;
      if (capM + handM >= 4) safetyBonus = 18; // opponent cannot match this month!
      else if (capM >= 2) safetyBonus = 7;
      else if (capM === 0 && val >= 13) safetyBonus = -12;

      scored.push({
        action: { type: 'playHand', cardId: card.id },
        score: -val * 1.15 + safetyBonus,
      });
    } else if (matches.length === 1 || matches.length === 3) {
      const gained = [card, ...matches];
      const yakuGain = evaluateYaku([...myCaptured, ...gained]).totalPoints - myProg.yakuPts;
      const valSum = gained.reduce((sum, c) => sum + hanafudaCardValue(c, myProg, oppProg), 0);
      const sweepBonus = matches.length === 3 ? 35 : 0;
      scored.push({
        action: { type: 'playHand', cardId: card.id },
        score: 70 + yakuGain * 50 + valSum + sweepBonus,
      });
    } else {
      // 2 matches on field: score each targetFieldId choice directly
      for (const fc of matches) {
        const other = matches.find((m) => m.id !== fc.id);
        const yakuGain = evaluateYaku([...myCaptured, card, fc]).totalPoints - myProg.yakuPts;
        const gainVal = hanafudaCardValue(card, myProg, oppProg) + hanafudaCardValue(fc, myProg, oppProg);
        const leaveRisk = other ? hanafudaCardValue(other, oppProg, myProg) * 0.2 : 0;
        scored.push({
          action: { type: 'playHand', cardId: card.id, targetFieldId: fc.id },
          score: 70 + yakuGain * 50 + gainVal - leaveRisk,
        });
      }
    }
  }

  return pickWeightedByDifficulty(scored, level, rng);
}

// ---------------------------------------------------------------------------
// 5. OLD MAID (抽鬼牌)
// ---------------------------------------------------------------------------

function chooseOldMaidAction(state, side, _difficulty, rng) {
  if (state.winner !== null || state.turn !== side) return null;
  const target = state.drawTarget;
  if (target === null || target === undefined) return null;
  const targetCount = state.handCounts?.[target] ?? (state.hands?.[target]?.length || 0);
  if (targetCount <= 0) return null;

  const cardIndex = targetCount === 1
    ? 0
    : Math.min(targetCount - 1, Math.max(0, Math.floor(rng() * targetCount)));
  return { type: 'draw', side, cardIndex };
}

// ---------------------------------------------------------------------------
// 6. HEART ATTACK (心臟病)
// ---------------------------------------------------------------------------

function chooseHeartAttackAction(state, side) {
  if (state.winner !== null) return null;
  if ((state.resignedSides || []).includes(side)) return null;

  if (
    state.slapActive
    && Array.isArray(state.centerPile)
    && state.centerPile.length > 0
    && !(state.slapOrder || []).includes(side)
  ) {
    return { type: 'slap', side, pileSeq: state.pileSeq };
  }

  if (
    state.turn === side
    && !state.flipLocked
    && (state.handCounts?.[side] ?? 0) > 0
  ) {
    return { type: 'flip', side };
  }

  return null;
}

// ---------------------------------------------------------------------------
// PUBLIC DISPATCHER
// ---------------------------------------------------------------------------

export function chooseAction({
  gameId,
  state,
  side,
  difficulty = 'medium',
  rng = Math.random,
}) {
  if (!state || state.winner !== null) return null;
  switch (gameId) {
    case 'big-two':
      return chooseBigTwoAction(state, side, difficulty, rng);
    case 'sevens':
      return chooseSevensAction(state, side, difficulty, rng);
    case 'jian-hong-dian':
      return chooseJianHongDianAction(state, side, difficulty, rng);
    case 'hanafuda':
      return chooseHanafudaAction(state, side, difficulty, rng);
    case 'old-maid':
      return chooseOldMaidAction(state, side, difficulty, rng);
    case 'heart-attack':
      return chooseHeartAttackAction(state, side);
    default:
      return null;
  }
}
