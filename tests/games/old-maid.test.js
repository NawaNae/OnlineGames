import test from 'node:test';
import assert from 'node:assert/strict';
import {
  OM_VALID_PLAYER_COUNTS,
  OldMaidModel,
  discardPairsFromHand,
} from '../../src/games/old-maid/OldMaidModel.js';
import { createGame } from '../../src/games/old-maid/index.js';

function countTotalCards(state) {
  return state.hands.reduce((sum, h) => sum + h.length, 0);
}

function countJokers(state) {
  return state.hands.flat().filter((c) => c.suit === 'joker').length;
}

test('OM_VALID_PLAYER_COUNTS allows 2, 3, 4 players', () => {
  assert.deepEqual([...OM_VALID_PLAYER_COUNTS], [2, 3, 4]);
});

test('discardPairsFromHand pairs matching ranks (2, 3, 4 copies) and never pairs Joker', () => {
  const hand = [
    { id: 'clubs-5', suit: 'clubs', rank: 5 },
    { id: 'hearts-5', suit: 'hearts', rank: 5 },
    { id: 'spades-5', suit: 'spades', rank: 5 },
    { id: 'clubs-9', suit: 'clubs', rank: 9 },
    { id: 'diamonds-9', suit: 'diamonds', rank: 9 },
    { id: 'hearts-9', suit: 'hearts', rank: 9 },
    { id: 'spades-9', suit: 'spades', rank: 9 },
    { id: 'joker-0', suit: 'joker', rank: 0 },
    { id: 'clubs-1', suit: 'clubs', rank: 1 },
  ];

  const { remaining, discardedPairs } = discardPairsFromHand(hand);
  assert.equal(discardedPairs.length, 3); // one pair of 5s, two pairs of 9s
  assert.deepEqual(
    remaining.map((c) => c.id),
    ['spades-5', 'joker-0', 'clubs-1'],
  );

  // Even two jokers hypothetically never pair
  const jokerRes = discardPairsFromHand([
    { id: 'joker-0', suit: 'joker', rank: 0 },
    { id: 'joker-1', suit: 'joker', rank: 0 },
  ]);
  assert.equal(jokerRes.discardedPairs.length, 0);
  assert.equal(jokerRes.remaining.length, 2);
});

test('OldMaidModel deals 53 cards deterministically and discards initial pairs', () => {
  for (const playerCount of [2, 3, 4]) {
    const m1 = new OldMaidModel({ playerCount, seed: 202611 });
    const m2 = new OldMaidModel({ playerCount, seed: 202611 });
    const s1 = m1.getState();
    const s2 = m2.getState();

    assert.deepEqual(s1.hands, s2.hands);
    assert.equal(s1.playerCount, playerCount);
    assert.equal(s1.sideLabels.length, playerCount);
    assert.equal(countJokers(s1), 1);
    assert.equal(countTotalCards(s1) + s1.discardedPairCount * 2, 53);
    assert.equal(
      s1.initialDiscards.reduce((a, b) => a + b, 0),
      s1.discardedPairCount,
    );

    // No duplicate non-joker ranks remain in any hand
    for (const hand of s1.hands) {
      const ranks = hand.filter((c) => c.suit !== 'joker').map((c) => c.rank);
      assert.equal(new Set(ranks).size, ranks.length);
    }

    assert.equal(s1.winner, null);
    assert.equal(s1.loser, null);
    assert.ok(s1.drawTarget !== null && s1.drawTarget !== s1.turn);
    assert.equal(typeof s1.turnBannerText, 'string');
    assert.equal(typeof s1.turnBannerSub, 'string');
  }
});

test('OldMaidModel draw action handles pairing, non-pairing, escape, and victory', () => {
  const model = new OldMaidModel({ playerCount: 3, seed: 77 });
  // Craft a controlled deterministic endgame state via deserialize
  model.deserialize({
    playerCount: 3,
    seed: 77,
    hands: [
      [{ id: 'clubs-7', suit: 'clubs', rank: 7 }, { id: 'hearts-2', suit: 'hearts', rank: 2 }],
      [{ id: 'spades-7', suit: 'spades', rank: 7 }, { id: 'joker-0', suit: 'joker', rank: 0 }],
      [{ id: 'diamonds-2', suit: 'diamonds', rank: 2 }],
    ],
    initialDiscards: [8, 8, 8],
    escapedOrder: [],
    loser: null,
    lastDraw: null,
    discardedPairCount: 24,
    shuffleSeq: 0,
    turn: 0,
    winner: null,
    resignedSides: [],
    lastEvent: '開始',
  });

  // Wrong turn rejected
  assert.equal(model.applyAction({ type: 'draw', side: 1, cardIndex: 0 }).ok, false);
  // Out-of-range cardIndex rejected
  assert.equal(model.applyAction({ type: 'draw', side: 0, cardIndex: 5 }).ok, false);
  assert.equal(model.applyAction({ type: 'draw', side: 0, cardIndex: -1 }).ok, false);
  assert.equal(model.applyAction({ type: 'draw', side: 0, cardIndex: 0.5 }).ok, false);

  // Side 0 draws spades-7 from target 1 -> pairs with clubs-7!
  const r1 = model.applyAction({ type: 'draw', side: 0, cardIndex: 0 });
  assert.equal(r1.ok, true);
  assert.equal(r1.paired, true);
  let st = model.getState();
  assert.equal(st.discardedPairCount, 25);
  assert.equal(st.hands[0].length, 1); // hearts-2 left
  assert.equal(st.hands[1].length, 1); // joker-0 left
  assert.equal(st.lastDraw.paired, true);
  assert.equal(st.lastDraw.pairCards.length, 2);
  assert.equal(st.lastDraw.drawnCard, null);
  assert.equal(st.turn, 1);
  assert.equal(st.drawTarget, 2);

  // Side 1 draws diamonds-2 (last card) from target 2 -> target 2 escapes immediately!
  const r2 = model.applyAction({ type: 'draw', side: 1, cardIndex: 0 });
  assert.equal(r2.ok, true);
  assert.equal(r2.paired, false);
  st = model.getState();
  assert.deepEqual(st.escapedOrder, [2]);
  assert.equal(st.lastDraw.paired, false);
  assert.equal(st.lastDraw.drawnCard.id, 'diamonds-2');
  assert.equal(st.turn, 0); // skips escaped side 2, moves to side 0
  assert.equal(st.drawTarget, 1);

  // Side 0 draws diamonds-2 (index 1) from side 1 -> pairs with hearts-2!
  // Side 0 escapes, side 1 is left holding only Joker -> game ends!
  const r3 = model.applyAction({ type: 'draw', side: 0, cardIndex: 1 });
  assert.equal(r3.ok, true);
  st = model.getState();
  assert.deepEqual(st.escapedOrder, [2, 0]);
  assert.equal(st.loser, 1);
  assert.equal(st.winner, 2); // first to escape!
  assert.equal(st.drawTarget, null);
  assert.equal(model.applyAction({ type: 'draw', side: 1, cardIndex: 0 }).ok, false);
});

test('OldMaidModel supports off-turn shuffleHand via canSideAct and deterministic PRNG', () => {
  const model = new OldMaidModel({ playerCount: 3, seed: 42 });
  const before = model.getState();
  const offTurnSide = (before.turn + 1) % 3;

  assert.equal(model.canSideAct(offTurnSide, { type: 'draw' }), false);
  assert.equal(model.canSideAct(offTurnSide, { type: 'shuffleHand' }), true);
  assert.equal(model.canSideAct(before.turn, { type: 'draw' }), true);

  const idsBefore = before.hands[offTurnSide].map((c) => c.id).sort();
  const res = model.applyAction({ type: 'shuffleHand', side: offTurnSide });
  assert.equal(res.ok, true);
  const after = model.getState();
  assert.equal(after.shuffleSeq, 1);
  assert.deepEqual(after.hands[offTurnSide].map((c) => c.id).sort(), idsBefore);
  assert.equal(after.turn, before.turn);

  // Player with < 2 cards cannot shuffle
  model.deserialize({
    ...after,
    hands: [
      [{ id: 'joker-0', suit: 'joker', rank: 0 }],
      [{ id: 'clubs-3', suit: 'clubs', rank: 3 }, { id: 'hearts-4', suit: 'hearts', rank: 4 }],
      [{ id: 'spades-3', suit: 'spades', rank: 3 }, { id: 'diamonds-4', suit: 'diamonds', rank: 4 }],
    ],
    turn: 1,
  });
  assert.equal(model.canSideAct(0, { type: 'shuffleHand' }), false);
  assert.equal(model.applyAction({ type: 'shuffleHand', side: 0 }).ok, false);
});

test('getPublicStateFor masks opponent hands and hides non-paired drawnCard from third parties', () => {
  const model = new OldMaidModel({ playerCount: 3, seed: 101 });
  model.deserialize({
    playerCount: 3,
    seed: 101,
    hands: [
      [{ id: 'clubs-7', suit: 'clubs', rank: 7 }, { id: 'hearts-2', suit: 'hearts', rank: 2 }],
      [{ id: 'spades-9', suit: 'spades', rank: 9 }, { id: 'joker-0', suit: 'joker', rank: 0 }],
      [{ id: 'diamonds-2', suit: 'diamonds', rank: 2 }, { id: 'clubs-9', suit: 'clubs', rank: 9 }, { id: 'hearts-7', suit: 'hearts', rank: 7 }],
    ],
    initialDiscards: [8, 8, 7],
    escapedOrder: [],
    loser: null,
    lastDraw: null,
    discardedPairCount: 23,
    shuffleSeq: 0,
    turn: 0,
    winner: null,
    resignedSides: [],
    lastEvent: '開始',
  });

  // Side 0 draws spades-9 from side 1 (not paired)
  const r = model.applyAction({ type: 'draw', side: 0, cardIndex: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.paired, false);

  const pub0 = model.getPublicStateFor(0);
  const pub1 = model.getPublicStateFor(1);
  const pub2 = model.getPublicStateFor(2);
  const pubSpec = model.getPublicStateFor(-1);

  // Own hand visible, opponents masked
  assert.equal(pub0.hands[0][0].hidden, undefined);
  assert.equal(pub0.hands[1].every((c) => c.hidden === true), true);
  assert.equal(pub0.hands[2].every((c) => c.hidden === true), true);
  assert.equal(pubSpec.hands.every((h) => h.every((c) => c.hidden === true)), true);

  // Drawer (0) and target (1) see drawnCard; third-party (2) and spectator (-1) see hidden
  assert.equal(pub0.lastDraw.drawnCard.id, 'spades-9');
  assert.equal(pub1.lastDraw.drawnCard.id, 'spades-9');
  assert.deepEqual(pub2.lastDraw.drawnCard, { hidden: true });
  assert.deepEqual(pubSpec.lastDraw.drawnCard, { hidden: true });

  // Local hotseat (viewerSide === null) gets full unmasked state
  const pubLocal = model.getPublicStateFor(null);
  assert.equal(pubLocal.hands[1][0].id, 'joker-0');
});

test('Full random-index playthrough finishes cleanly for 2, 3, and 4 players', () => {
  for (const playerCount of [2, 3, 4]) {
    const model = new OldMaidModel({ playerCount, seed: 500 + playerCount });
    let steps = 0;
    while (model.getState().winner === null && steps < 600) {
      const st = model.getState();
      const targetLen = st.handCounts[st.drawTarget];
      const cardIndex = steps % targetLen;
      const res = model.applyAction({ type: 'draw', side: st.turn, cardIndex });
      assert.equal(res.ok, true);
      steps += 1;
    }
    const finalState = model.getState();
    assert.notEqual(finalState.winner, null, `Game should terminate for ${playerCount}p`);
    assert.equal(finalState.winner, finalState.escapedOrder[0]);
    assert.notEqual(finalState.loser, null);
    assert.equal(finalState.hands[finalState.loser].length, 1);
    assert.equal(finalState.hands[finalState.loser][0].suit, 'joker');
    assert.equal(finalState.discardedPairCount, 26);
  }
});

test('resign handles 2-player immediate win and 3-player mid-game Joker transfer', () => {
  const m2 = new OldMaidModel({ playerCount: 2, seed: 12 });
  const r2 = m2.resign(0);
  assert.equal(r2.ok, true);
  assert.equal(m2.getState().winner, 1);
  assert.equal(m2.getState().loser, 0);
  assert.equal(m2.resign(1).ok, false);

  const m3 = new OldMaidModel({ playerCount: 3, seed: 13 });
  // Find whoever currently holds the Joker and make them resign
  const st0 = m3.getState();
  const jokerHolder = st0.hands.findIndex((h) => h.some((c) => c.suit === 'joker'));
  assert.notEqual(jokerHolder, -1);

  const r3 = m3.resign(jokerHolder);
  assert.equal(r3.ok, true);
  const st1 = m3.getState();
  if (st1.winner === null) {
    // Joker must have been transferred cleanly to one of the remaining active players
    assert.equal(countJokers(st1), 1);
    assert.equal(st1.hands[jokerHolder].length, 0);
    // And the remaining 2 players can play to completion!
    let guard = 0;
    while (m3.getState().winner === null && guard < 400) {
      const s = m3.getState();
      const idx = guard % s.handCounts[s.drawTarget];
      assert.equal(m3.applyAction({ type: 'draw', side: s.turn, cardIndex: idx }).ok, true);
      guard += 1;
    }
    const end = m3.getState();
    assert.notEqual(end.winner, null);
    assert.equal(end.hands[end.loser][0].suit, 'joker');
  }
});

test('serialize and deserialize round-trip preserves full OldMaidModel state', () => {
  const m1 = new OldMaidModel({ playerCount: 4, seed: 888 });
  m1.applyAction({ type: 'shuffleHand', side: 2 });
  const s = m1.getState();
  m1.applyAction({ type: 'draw', side: s.turn, cardIndex: 0 });

  const snap = m1.serialize();
  const m2 = new OldMaidModel({ playerCount: 2, seed: 1 });
  m2.deserialize(snap);

  assert.deepEqual(m2.getState(), m1.getState());
});

test('getPublicStateFor exposes paired cards to everyone and reveals all hands after game over', () => {
  const model = new OldMaidModel({ playerCount: 3, seed: 55 });
  model.deserialize({
    playerCount: 3,
    seed: 55,
    hands: [
      [{ id: 'clubs-8', suit: 'clubs', rank: 8 }],
      [{ id: 'hearts-8', suit: 'hearts', rank: 8 }, { id: 'joker-0', suit: 'joker', rank: 0 }],
      [],
    ],
    initialDiscards: [9, 8, 9],
    escapedOrder: [2],
    loser: null,
    lastDraw: null,
    discardedPairCount: 25,
    shuffleSeq: 0,
    turn: 0,
    winner: null,
    resignedSides: [],
    lastEvent: '開始',
  });

  // Side 0 draws hearts-8 from side 1 -> pairs & wins (side 2 already escaped first, side 0 second, side 1 left with joker)
  const r = model.applyAction({ type: 'draw', side: 0, cardIndex: 0 });
  assert.equal(r.ok, true);
  assert.equal(r.paired, true);

  const pubSpec = model.getPublicStateFor(-1);
  assert.equal(pubSpec.winner, 2);
  assert.equal(pubSpec.loser, 1);
  assert.equal(pubSpec.lastDraw.paired, true);
  assert.equal(pubSpec.lastDraw.pairCards.length, 2);
  assert.equal(pubSpec.hands[1][0].suit, 'joker');
});

test('createGame factory instantiates model and view with minimal mount stub', () => {
  const fakeTable = { innerHTML: '', addEventListener() {} };
  const fakeMount = {
    innerHTML: '',
    querySelector() { return fakeTable; },
  };
  const game = createGame(fakeMount, {});
  assert.equal(game.model.gameId, 'old-maid');
  assert.equal(game.model.getState().playerCount, 2);
  game.view.render(game.model.getPublicStateFor(0), {
    localSide: 0,
    players: [
      { nickname: '愛麗絲', avatar: '🦊' },
      { nickname: '鮑伯', avatar: '🐼' },
    ],
    getPlayerName: (s) => (s === 0 ? '愛麗絲' : '鮑伯'),
    dispatch: () => {},
  });
  assert.ok(fakeTable.innerHTML.includes('愛麗絲'));
  assert.ok(fakeTable.innerHTML.includes('鮑伯'));
  assert.ok(fakeTable.innerHTML.includes('om-target-zone'));
  assert.ok(fakeTable.innerHTML.includes('om-draw-fan'));
  assert.ok(fakeTable.innerHTML.includes('data-draw-idx="0"'));
  game.view.destroy();
  assert.equal(fakeMount.innerHTML, '');
});

test('OldMaid tracks actionSeq and cardIndex on draw for directional card flight', () => {
  const g = new OldMaidModel({ seed: 42, playerCount: 2 });
  assert.equal(g.getState().actionSeq, 0);
  const actor = g.getState().turn;
  assert.equal(g.applyAction({ type: 'draw', side: actor, cardIndex: 0 }).ok, true);
  const st = g.getState();
  assert.equal(st.actionSeq, 1);
  assert.equal(st.lastDraw.cardIndex, 0);
});
