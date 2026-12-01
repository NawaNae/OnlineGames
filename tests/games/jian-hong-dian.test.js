import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JianHongDianModel,
  JHD_VALID_PLAYER_COUNTS,
  canCardsMatch,
  getCardRedPoints,
  calculateRedScore,
} from '../../src/games/jian-hong-dian/JianHongDianModel.js';
import { createStandardDeck } from '../../src/games/shared/playingCards.js';

function card(suit, rank) {
  return { id: `${suit}-${rank}`, suit, rank };
}

test('canCardsMatch enforces 1..9 sum-to-10 and 10/J/Q/K equal-rank rules', () => {
  assert.equal(canCardsMatch(card('hearts', 1), card('spades', 9)), true);
  assert.equal(canCardsMatch(card('diamonds', 2), card('clubs', 8)), true);
  assert.equal(canCardsMatch(card('hearts', 3), card('hearts', 7)), true);
  assert.equal(canCardsMatch(card('spades', 4), card('diamonds', 6)), true);
  assert.equal(canCardsMatch(card('clubs', 5), card('hearts', 5)), true);

  assert.equal(canCardsMatch(card('hearts', 10), card('clubs', 10)), true);
  assert.equal(canCardsMatch(card('diamonds', 11), card('spades', 11)), true);
  assert.equal(canCardsMatch(card('hearts', 12), card('diamonds', 12)), true);
  assert.equal(canCardsMatch(card('spades', 13), card('clubs', 13)), true);

  // Non-matches
  assert.equal(canCardsMatch(card('hearts', 1), card('spades', 1)), false);
  assert.equal(canCardsMatch(card('hearts', 9), card('spades', 9)), false);
  assert.equal(canCardsMatch(card('hearts', 10), card('spades', 1)), false);
  assert.equal(canCardsMatch(card('hearts', 10), card('spades', 9)), false);
  assert.equal(canCardsMatch(card('hearts', 11), card('spades', 12)), false);
  assert.equal(canCardsMatch(card('hearts', 4), card('spades', 5)), false);
  assert.equal(canCardsMatch(null, card('hearts', 5)), false);
});

test('getCardRedPoints and calculateRedScore score red cards accurately (full deck = 210)', () => {
  assert.equal(getCardRedPoints(card('hearts', 1)), 20);
  assert.equal(getCardRedPoints(card('diamonds', 1)), 20);
  for (let r = 2; r <= 8; r += 1) {
    assert.equal(getCardRedPoints(card('hearts', r)), r);
    assert.equal(getCardRedPoints(card('diamonds', r)), r);
  }
  for (const r of [9, 10, 11, 12, 13]) {
    assert.equal(getCardRedPoints(card('hearts', r)), 10);
    assert.equal(getCardRedPoints(card('diamonds', r)), 10);
  }
  for (let r = 1; r <= 13; r += 1) {
    assert.equal(getCardRedPoints(card('spades', r)), 0);
    assert.equal(getCardRedPoints(card('clubs', r)), 0);
  }
  assert.equal(getCardRedPoints(null), 0);

  const deck = createStandardDeck();
  assert.equal(calculateRedScore(deck), 210);
});

test('JianHongDian deals deterministically for 2, 3, and 4 players with 52 unique cards', () => {
  assert.deepEqual([...JHD_VALID_PLAYER_COUNTS], [2, 3, 4]);

  const expectedHandSizes = { 2: 12, 3: 8, 4: 6 };
  for (const count of JHD_VALID_PLAYER_COUNTS) {
    const g1 = new JianHongDianModel({ playerCount: count, seed: 2026 });
    const g2 = new JianHongDianModel({ playerCount: count, seed: 2026 });
    assert.deepEqual(g1.serialize(), g2.serialize());

    const st = g1.getState();
    assert.equal(st.playerCount, count);
    assert.equal(st.hands.length, count);
    assert.equal(st.field.length, 4);
    assert.equal(st.deckCount, 24);
    assert.equal(st.deck, undefined);
    assert.equal(st.phase, 'play_hand');
    assert.equal(st.turn, 0);
    assert.equal(st.winner, null);
    assert.equal(st.sideLabels.length, count);

    for (let i = 0; i < count; i += 1) {
      assert.equal(st.hands[i].length, expectedHandSizes[count]);
      assert.equal(st.handCounts[i], expectedHandSizes[count]);
      assert.equal(st.scores[i], 0);
    }

    const ser = g1.serialize();
    const allIds = new Set([
      ...ser.hands.flat().map((c) => c.id),
      ...ser.field.map((c) => c.id),
      ...ser.deck.map((c) => c.id),
    ]);
    assert.equal(allIds.size, 52);
  }
});

test('getPublicStateFor masks opponent hands and hides deck contents', () => {
  const game = new JianHongDianModel({ playerCount: 3, seed: 101 });

  const p0 = game.getPublicStateFor(0);
  assert.equal(p0.deck, undefined);
  assert.equal(p0.deckCount, 24);
  assert.equal(p0.hands[0].every((c) => !c.hidden && Boolean(c.id)), true);
  assert.equal(p0.hands[1].every((c) => c.hidden === true && c.id === undefined), true);
  assert.equal(p0.hands[2].every((c) => c.hidden === true && c.id === undefined), true);

  const p2 = game.getPublicStateFor(2);
  assert.equal(p2.hands[2].every((c) => !c.hidden && Boolean(c.id)), true);
  assert.equal(p2.hands[0].every((c) => c.hidden === true), true);
  assert.equal(p2.hands[1].every((c) => c.hidden === true), true);

  const spec = game.getPublicStateFor(-1);
  assert.equal(spec.hands.every((h) => h.every((c) => c.hidden === true)), true);
});

test('playCard handles 0-match placement, 1-match capture, and automatic deck flip', () => {
  const game = new JianHongDianModel({ playerCount: 2, seed: 7 });
  game.deserialize({
    playerCount: 2,
    seed: 7,
    turn: 0,
    phase: 'play_hand',
    hands: [
      [card('hearts', 1), card('clubs', 3)], // P0: ♥A (20), ♣3 (0)
      [card('spades', 2), card('diamonds', 10)],
    ],
    field: [card('spades', 9), card('clubs', 12)], // ♠9 matches ♥A; ♣Q unmatched
    deck: [card('diamonds', 12), card('spades', 4)], // ♦Q (10) matches ♣Q!
    captured: [[], []],
    scores: [0, 0],
    pendingCard: null,
    matchCandidates: [],
    lastFlipped: null,
    winner: null,
    resignedSides: [],
    lastEvent: '',
  });

  // Out-of-turn action is rejected
  assert.equal(game.canSideAct(1), false);
  assert.equal(game.applyAction({ type: 'playCard', side: 1, cardId: 'spades-2' }).ok, false);

  // P0 plays ♥A -> auto-matches ♠9 (+20 pts), then flips ♦Q -> auto-matches ♣Q (+10 pts)
  const res = game.applyAction({ type: 'playCard', side: 0, cardId: 'hearts-1' });
  assert.equal(res.ok, true);

  const st = game.getState();
  assert.equal(st.turn, 1);
  assert.equal(st.phase, 'play_hand');
  assert.equal(st.scores[0], 30);
  assert.equal(st.captured[0].length, 4);
  assert.equal(st.field.length, 0);
  assert.equal(st.deckCount, 1);
  assert.equal(st.lastFlipped.id, 'diamonds-12');

  // P1 plays ♠2 (0 matches -> onto field), flips ♠4 (0 matches -> onto field)
  const res2 = game.applyAction({ type: 'playCard', side: 1, cardId: 'spades-2' });
  assert.equal(res2.ok, true);
  const st2 = game.getState();
  assert.equal(st2.turn, 0);
  assert.equal(st2.field.map((c) => c.id).includes('spades-2'), true);
  assert.equal(st2.field.map((c) => c.id).includes('spades-4'), true);
  assert.equal(st2.deckCount, 0);
});

test('playCard and deck flip enter choose_hand_match / choose_deck_match when 2+ field cards match', () => {
  const game = new JianHongDianModel({ playerCount: 2, seed: 8 });
  game.deserialize({
    playerCount: 2,
    seed: 8,
    turn: 0,
    phase: 'play_hand',
    hands: [
      [card('spades', 1), card('clubs', 4)],
      [card('spades', 5), card('clubs', 6)],
    ],
    field: [
      card('hearts', 9),   // red 9 = 10 pts (matches ♠A)
      card('clubs', 9),    // black 9 = 0 pts (matches ♠A)
      card('diamonds', 13), // red K = 10 pts (matches ♠K)
      card('clubs', 13),    // black K = 0 pts (matches ♠K)
    ],
    deck: [card('spades', 13)], // top of deck matches both K's on field!
    captured: [[], []],
    scores: [0, 0],
    pendingCard: null,
    matchCandidates: [],
    lastFlipped: null,
    winner: null,
    resignedSides: [],
    lastEvent: '',
  });

  // Step 1: P0 plays ♠A -> 2 matching 9's -> choose_hand_match
  assert.equal(game.applyAction({ type: 'playCard', side: 0, cardId: 'spades-1' }).ok, true);
  let st = game.getState();
  assert.equal(st.phase, 'choose_hand_match');
  assert.equal(st.pendingCard.id, 'spades-1');
  assert.deepEqual([...st.matchCandidates].sort(), ['clubs-9', 'hearts-9']);
  assert.equal(st.turn, 0);

  // Rejects playCard or invalid fieldCardId while choosing
  assert.equal(game.applyAction({ type: 'playCard', side: 0, cardId: 'clubs-4' }).ok, false);
  assert.equal(game.applyAction({ type: 'chooseMatch', side: 0, fieldCardId: 'diamonds-13' }).ok, false);

  // Step 2: P0 picks ♥9 (+10 pts) -> triggers deck flip of ♠K -> 2 matching K's -> choose_deck_match!
  assert.equal(game.applyAction({ type: 'chooseMatch', side: 0, fieldCardId: 'hearts-9' }).ok, true);
  st = game.getState();
  assert.equal(st.phase, 'choose_deck_match');
  assert.equal(st.pendingCard.id, 'spades-13');
  assert.equal(st.lastFlipped.id, 'spades-13');
  assert.deepEqual([...st.matchCandidates].sort(), ['clubs-13', 'diamonds-13']);
  assert.equal(st.scores[0], 10);
  assert.equal(st.turn, 0);

  // Serialize/deserialize mid-choice preserves exact pending state
  const clone = new JianHongDianModel({ playerCount: 2, seed: 1 });
  clone.deserialize(game.serialize());
  assert.deepEqual(clone.getState(), st);

  // Step 3: P0 picks ♦K (+10 pts) -> ends turn, advances to P1
  assert.equal(game.applyAction({ type: 'chooseMatch', side: 0, fieldCardId: 'diamonds-13' }).ok, true);
  st = game.getState();
  assert.equal(st.phase, 'play_hand');
  assert.equal(st.pendingCard, null);
  assert.deepEqual(st.matchCandidates, []);
  assert.equal(st.scores[0], 20);
  assert.equal(st.turn, 1);
  assert.equal(st.deckCount, 0);
});

test('Game ends when all hands are empty and determines winner or draw by red points', () => {
  // Winner case
  const g1 = new JianHongDianModel({ playerCount: 2, seed: 11 });
  g1.deserialize({
    playerCount: 2,
    seed: 11,
    turn: 1,
    phase: 'play_hand',
    hands: [[], [card('hearts', 1)]],
    field: [card('clubs', 9)],
    deck: [],
    captured: [[card('diamonds', 10)], []], // P0 has 10 pts
    scores: [10, 0],
    pendingCard: null,
    matchCandidates: [],
    lastFlipped: null,
    winner: null,
    resignedSides: [],
    lastEvent: '',
  });
  assert.equal(g1.applyAction({ type: 'playCard', side: 1, cardId: 'hearts-1' }).ok, true);
  const s1 = g1.getState();
  assert.equal(s1.scores[1], 20);
  assert.equal(s1.winner, 1);
  assert.equal(g1.canSideAct(0), false);
  assert.equal(g1.canSideAct(1), false);

  // Draw case
  const g2 = new JianHongDianModel({ playerCount: 2, seed: 12 });
  g2.deserialize({
    playerCount: 2,
    seed: 12,
    turn: 1,
    phase: 'play_hand',
    hands: [[], [card('spades', 3)]],
    field: [card('clubs', 2)],
    deck: [],
    captured: [[card('hearts', 10)], [card('diamonds', 11)]], // 10 vs 10
    scores: [10, 10],
    pendingCard: null,
    matchCandidates: [],
    lastFlipped: null,
    winner: null,
    resignedSides: [],
    lastEvent: '',
  });
  assert.equal(g2.applyAction({ type: 'playCard', side: 1, cardId: 'spades-3' }).ok, true);
  assert.equal(g2.getState().winner, 'draw');
});

test('resign handles 2-player immediate win and 3-player elimination cleanly', () => {
  const g2 = new JianHongDianModel({ playerCount: 2, seed: 5 });
  assert.equal(g2.resign(0).ok, true);
  assert.equal(g2.getState().winner, 1);
  assert.equal(g2.resign(1).ok, false);

  const g3 = new JianHongDianModel({ playerCount: 3, seed: 6 });
  assert.equal(g3.resign(0).ok, true);
  let st = g3.getState();
  assert.equal(st.winner, null);
  assert.deepEqual(st.resignedSides, [0]);
  assert.equal(st.turn, 1);
  assert.equal(g3.canSideAct(0), false);
  assert.equal(g3.resign(0).ok, false);

  assert.equal(g3.resign(2).ok, true);
  st = g3.getState();
  assert.equal(st.winner, 1);

  // Resign mid-choose_hand_match returns pendingCard to field and advances turn
  const gMid = new JianHongDianModel({ playerCount: 3, seed: 15 });
  gMid.deserialize({
    playerCount: 3,
    seed: 15,
    turn: 0,
    phase: 'play_hand',
    hands: [[card('spades', 1)], [card('clubs', 2)], [card('hearts', 3)]],
    field: [card('hearts', 9), card('clubs', 9)],
    deck: [],
    captured: [[], [], []],
    scores: [0, 0, 0],
    pendingCard: null,
    matchCandidates: [],
    lastFlipped: null,
    winner: null,
    resignedSides: [],
    lastEvent: '',
  });
  assert.equal(gMid.applyAction({ type: 'playCard', side: 0, cardId: 'spades-1' }).ok, true);
  assert.equal(gMid.getState().phase, 'choose_hand_match');
  assert.equal(gMid.resign(0).ok, true);
  const stMid = gMid.getState();
  assert.equal(stMid.phase, 'play_hand');
  assert.equal(stMid.pendingCard, null);
  assert.equal(stMid.turn, 1);
  assert.equal(stMid.field.some((c) => c.id === 'spades-1'), true);
});

test('Full automated playthroughs for 2, 3, and 4 players finish cleanly conserving all 52 cards & 210 red points', () => {
  for (const playerCount of JHD_VALID_PLAYER_COUNTS) {
    const game = new JianHongDianModel({ playerCount, seed: 900 + playerCount });
    let steps = 0;
    while (game.getState().winner === null && steps < 200) {
      const st = game.getState();
      const side = st.turn;
      if (st.phase === 'play_hand') {
        const res = game.applyAction({ type: 'playCard', side, cardId: st.hands[side][0].id });
        assert.equal(res.ok, true, res.error);
      } else {
        const res = game.applyAction({ type: 'chooseMatch', side, fieldCardId: st.matchCandidates[0] });
        assert.equal(res.ok, true, res.error);
      }
      steps += 1;
    }

    const end = game.getState();
    assert.notEqual(end.winner, null);
    assert.equal(end.deckCount, 0);
    assert.equal(end.hands.every((h) => h.length === 0), true);

    const allCards = [...end.field, ...end.captured.flat()];
    assert.equal(allCards.length, 52);
    assert.equal(calculateRedScore(allCards), 210);
    assert.equal(
      end.scores.reduce((a, b) => a + b, 0) + calculateRedScore(end.field),
      210,
    );
  }
});

test('JianHongDian records actionSeq and lastMoves for hand play and deck flip animations', () => {
  const g = new JianHongDianModel({ seed: 33, playerCount: 2 });
  assert.equal(g.getState().actionSeq, 0);
  const firstCard = g.getState().hands[0][0];
  assert.equal(g.applyAction({ type: 'playCard', side: 0, cardId: firstCard.id }).ok, true);
  const st = g.getState();
  assert.equal(st.actionSeq, 1);
  assert.ok(Array.isArray(st.lastMoves) && st.lastMoves.length >= 1);
  assert.equal(st.lastMoves[0].side, 0);
  assert.equal(st.lastMoves[0].card.id, firstCard.id);
});
