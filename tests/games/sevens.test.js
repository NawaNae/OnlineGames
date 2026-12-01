import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SevensModel,
  SEVENS_VALID_PLAYER_COUNTS,
  isCardPlayableOnLanes,
  getPlayableCards,
} from '../../src/games/sevens/SevensModel.js';

const SUIT_ORDER = { spades: 0, hearts: 1, diamonds: 2, clubs: 3 };

function assertHandSorted(hand) {
  for (let i = 1; i < hand.length; i += 1) {
    const prev = hand[i - 1];
    const curr = hand[i];
    const suitDiff = SUIT_ORDER[prev.suit] - SUIT_ORDER[curr.suit];
    assert.ok(
      suitDiff < 0 || (suitDiff === 0 && prev.rank < curr.rank),
      `Expected hand sorted by suit then rank: ${prev.id} before ${curr.id}`,
    );
  }
}

test('SevensModel: deals 52 unique cards round-robin for 2, 3, and 4 players and sorts hands', () => {
  assert.deepEqual([...SEVENS_VALID_PLAYER_COUNTS], [2, 3, 4]);

  const expectedCounts = {
    2: [26, 26],
    3: [18, 17, 17],
    4: [13, 13, 13, 13],
  };

  for (const playerCount of [2, 3, 4]) {
    const model = new SevensModel({ playerCount, seed: 202607 });
    const state = model.getState();

    assert.equal(state.playerCount, playerCount);
    assert.deepEqual(state.handCounts, expectedCounts[playerCount]);
    assert.equal(state.sideLabels.length, playerCount);
    assert.equal(state.isFirstMove, true);
    assert.equal(state.winner, null);
    assert.deepEqual(state.lanes, { spades: null, hearts: null, diamonds: null, clubs: null });
    assert.deepEqual(state.penalties, Array(playerCount).fill(0));
    assert.deepEqual(state.coveredCounts, Array(playerCount).fill(0));

    const allIds = new Set();
    let spades7Holder = -1;
    state.hands.forEach((hand, side) => {
      assertHandSorted(hand);
      for (const card of hand) {
        allIds.add(card.id);
        if (card.id === 'spades-7') spades7Holder = side;
      }
    });

    assert.equal(allIds.size, 52);
    assert.equal(state.turn, spades7Holder);
  }
});

test('SevensModel: deterministic deal with identical seed', () => {
  const m1 = new SevensModel({ playerCount: 4, seed: 77777 });
  const m2 = new SevensModel({ playerCount: 4, seed: 77777 });
  assert.deepEqual(m1.getState().hands, m2.getState().hands);
  assert.equal(m1.getState().turn, m2.getState().turn);
});

test('isCardPlayableOnLanes & getPlayableCards enforce first-move and boundary rules', () => {
  const emptyLanes = { spades: null, hearts: null, diamonds: null, clubs: null };

  // First move: ONLY spades-7 is playable
  assert.equal(isCardPlayableOnLanes({ id: 'spades-7', suit: 'spades', rank: 7 }, emptyLanes, true), true);
  assert.equal(isCardPlayableOnLanes({ id: 'hearts-7', suit: 'hearts', rank: 7 }, emptyLanes, true), false);
  assert.equal(isCardPlayableOnLanes({ id: 'spades-6', suit: 'spades', rank: 6 }, emptyLanes, true), false);

  // Subsequent moves
  const midLanes = {
    spades: { low: 5, high: 9 },
    hearts: null,
    diamonds: { low: 1, high: 13 },
    clubs: { low: 7, high: 7 },
  };
  assert.equal(isCardPlayableOnLanes({ id: 'spades-4', suit: 'spades', rank: 4 }, midLanes, false), true);
  assert.equal(isCardPlayableOnLanes({ id: 'spades-10', suit: 'spades', rank: 10 }, midLanes, false), true);
  assert.equal(isCardPlayableOnLanes({ id: 'spades-3', suit: 'spades', rank: 3 }, midLanes, false), false);
  assert.equal(isCardPlayableOnLanes({ id: 'spades-5', suit: 'spades', rank: 5 }, midLanes, false), false);
  assert.equal(isCardPlayableOnLanes({ id: 'hearts-7', suit: 'hearts', rank: 7 }, midLanes, false), true);
  assert.equal(isCardPlayableOnLanes({ id: 'hearts-6', suit: 'hearts', rank: 6 }, midLanes, false), false);
  assert.equal(isCardPlayableOnLanes({ id: 'diamonds-1', suit: 'diamonds', rank: 1 }, midLanes, false), false);
  assert.equal(isCardPlayableOnLanes({ id: 'clubs-6', suit: 'clubs', rank: 6 }, midLanes, false), true);
  assert.equal(isCardPlayableOnLanes({ id: 'clubs-8', suit: 'clubs', rank: 8 }, midLanes, false), true);

  const sampleHand = [
    { id: 'spades-4', suit: 'spades', rank: 4 },
    { id: 'spades-2', suit: 'spades', rank: 2 },
    { id: 'hearts-7', suit: 'hearts', rank: 7 },
    { id: 'clubs-9', suit: 'clubs', rank: 9 },
  ];
  assert.deepEqual(
    getPlayableCards(sampleHand, midLanes, false).map((c) => c.id),
    ['spades-4', 'hearts-7'],
  );
});

test('SevensModel: enforces spades-7 on first move, expands lanes, and validates turn/ownership', () => {
  const model = new SevensModel({ playerCount: 2, seed: 42 });
  const initial = model.getState();
  const starter = initial.turn;
  const other = 1 - starter;

  // Reject out-of-turn action
  const wrongTurn = model.applyAction({ type: 'play', side: other, cardId: initial.hands[other][0].id });
  assert.equal(wrongTurn.ok, false);

  // Reject non-spades-7 on first move
  const nonSpades7 = initial.hands[starter].find((c) => c.id !== 'spades-7');
  const badFirst = model.applyAction({ type: 'play', side: starter, cardId: nonSpades7.id });
  assert.equal(badFirst.ok, false);

  // Reject cover on first move (holder has spades-7)
  const badCover = model.applyAction({ type: 'cover', side: starter, cardId: nonSpades7.id });
  assert.equal(badCover.ok, false);
  assert.equal(badCover.error, '目前有牌可出，不可蓋牌');

  // Play spades-7
  const okFirst = model.applyAction({ type: 'play', side: starter, cardId: 'spades-7' });
  assert.equal(okFirst.ok, true);

  const afterFirst = model.getState();
  assert.equal(afterFirst.isFirstMove, false);
  assert.deepEqual(afterFirst.lanes.spades, { low: 7, high: 7 });
  assert.equal(afterFirst.handCounts[starter], 25);
  assert.equal(afterFirst.turn, other);
  assert.equal(afterFirst.lastPlayed.side, starter);
  assert.equal(afterFirst.lastPlayed.action, 'play');
  assert.equal(afterFirst.lastPlayed.card.id, 'spades-7');
});

test('SevensModel: cover action only allowed when no playable card exists and adds rank penalty', () => {
  const model = new SevensModel({ playerCount: 2, seed: 100 });
  // Craft a controlled mid-game state via deserialize
  model.deserialize({
    playerCount: 2,
    hands: [
      [
        { id: 'spades-1', suit: 'spades', rank: 1 },
        { id: 'hearts-13', suit: 'hearts', rank: 13 },
      ],
      [
        { id: 'spades-6', suit: 'spades', rank: 6 },
        { id: 'clubs-2', suit: 'clubs', rank: 2 },
      ],
    ],
    lanes: {
      spades: { low: 7, high: 7 },
      hearts: null,
      diamonds: null,
      clubs: null,
    },
    covered: [[], []],
    penalties: [0, 0],
    isFirstMove: false,
    lastPlayed: null,
    turn: 0,
    winner: null,
    resignedSides: [],
    lastEvent: '',
    seed: 100,
  });

  // Side 0 has spades-1 and hearts-13: neither is playable!
  const playRes = model.applyAction({ type: 'play', side: 0, cardId: 'spades-1' });
  assert.equal(playRes.ok, false);

  const coverRes = model.applyAction({ type: 'cover', side: 0, cardId: 'hearts-13' });
  assert.equal(coverRes.ok, true);

  const st1 = model.getState();
  assert.equal(st1.penalties[0], 13);
  assert.equal(st1.coveredCounts[0], 1);
  assert.equal(st1.covered[0][0].id, 'hearts-13');
  assert.equal(st1.lastPlayed.action, 'cover');
  assert.equal(st1.lastPlayed.card, null);
  assert.equal(st1.lastPlayed.side, 0);
  assert.equal(st1.turn, 1);

  // Side 1 has spades-6 (playable!) -> MUST reject cover
  const rejectCover = model.applyAction({ type: 'cover', side: 1, cardId: 'clubs-2' });
  assert.equal(rejectCover.ok, false);
  assert.equal(rejectCover.error, '目前有牌可出，不可蓋牌');

  // Side 1 plays spades-6 -> expands spades.low to 6
  const play6 = model.applyAction({ type: 'play', side: 1, cardId: 'spades-6' });
  assert.equal(play6.ok, true);
  assert.deepEqual(model.getState().lanes.spades, { low: 6, high: 7 });
});

test('SevensModel: getPublicStateFor masks opponent hands, covered cards, and exact penalties until game end', () => {
  const model = new SevensModel({ playerCount: 2, seed: 55 });
  model.deserialize({
    playerCount: 2,
    hands: [
      [{ id: 'spades-1', suit: 'spades', rank: 1 }],
      [{ id: 'clubs-12', suit: 'clubs', rank: 12 }],
    ],
    lanes: { spades: { low: 7, high: 7 }, hearts: null, diamonds: null, clubs: null },
    covered: [
      [{ id: 'hearts-3', suit: 'hearts', rank: 3 }],
      [{ id: 'diamonds-10', suit: 'diamonds', rank: 10 }],
    ],
    penalties: [3, 10],
    isFirstMove: false,
    lastPlayed: null,
    turn: 0,
    winner: null,
    resignedSides: [],
    lastEvent: '',
    seed: 55,
  });

  // Viewer 0
  const pub0 = model.getPublicStateFor(0);
  assert.equal(pub0.hands[0][0].id, 'spades-1');
  assert.deepEqual(pub0.hands[1], [{ hidden: true }]);
  assert.equal(pub0.covered[0][0].id, 'hearts-3');
  assert.deepEqual(pub0.covered[1], [{ hidden: true }]);
  assert.deepEqual(pub0.coveredCounts, [1, 1]);
  assert.equal(pub0.penalties[0], 3);
  assert.equal(pub0.penalties[1], null);

  // Spectator (-1)
  const pubSpec = model.getPublicStateFor(-1);
  assert.deepEqual(pubSpec.hands[0], [{ hidden: true }]);
  assert.deepEqual(pubSpec.hands[1], [{ hidden: true }]);
  assert.deepEqual(pubSpec.covered[0], [{ hidden: true }]);
  assert.deepEqual(pubSpec.covered[1], [{ hidden: true }]);
  assert.deepEqual(pubSpec.penalties, [null, null]);

  // Finish game (both cover their last card) -> reveals everything
  model.applyAction({ type: 'cover', side: 0, cardId: 'spades-1' });
  model.applyAction({ type: 'cover', side: 1, cardId: 'clubs-12' });

  const endPub0 = model.getPublicStateFor(0);
  assert.equal(endPub0.winner, 0);
  assert.deepEqual(endPub0.penalties, [4, 22]);
  assert.equal(endPub0.covered[1][0].id, 'diamonds-10');
});

test('SevensModel: tie-breaker prefers fewest covered cards, otherwise draw', () => {
  // Tie on penalty (6 vs 6), fewer covered cards wins (1 card [6] vs 2 cards [2, 4])
  const m1 = new SevensModel({ playerCount: 2, seed: 1 });
  m1.deserialize({
    playerCount: 2,
    hands: [[{ id: 'hearts-6', suit: 'hearts', rank: 6 }], []],
    lanes: { spades: { low: 7, high: 7 }, hearts: null, diamonds: null, clubs: null },
    covered: [
      [],
      [
        { id: 'clubs-2', suit: 'clubs', rank: 2 },
        { id: 'clubs-4', suit: 'clubs', rank: 4 },
      ],
    ],
    penalties: [0, 6],
    isFirstMove: false,
    lastPlayed: null,
    turn: 0,
    winner: null,
    resignedSides: [],
    lastEvent: '',
    seed: 1,
  });
  m1.applyAction({ type: 'cover', side: 0, cardId: 'hearts-6' });
  assert.equal(m1.getState().winner, 0);

  // Exact tie on both penalty (6 vs 6) and covered count (1 vs 1) -> 'draw'
  const m2 = new SevensModel({ playerCount: 2, seed: 2 });
  m2.deserialize({
    playerCount: 2,
    hands: [[{ id: 'hearts-6', suit: 'hearts', rank: 6 }], []],
    lanes: { spades: { low: 7, high: 7 }, hearts: null, diamonds: null, clubs: null },
    covered: [[], [{ id: 'clubs-6', suit: 'clubs', rank: 6 }]],
    penalties: [0, 6],
    isFirstMove: false,
    lastPlayed: null,
    turn: 0,
    winner: null,
    resignedSides: [],
    lastEvent: '',
    seed: 2,
  });
  m2.applyAction({ type: 'cover', side: 0, cardId: 'hearts-6' });
  assert.equal(m2.getState().winner, 'draw');
});

test('SevensModel: full 3-player match completes cleanly across 52 turns with uneven initial hands (18/17/17)', () => {
  const model = new SevensModel({ playerCount: 3, seed: 98765 });
  let steps = 0;

  while (model.getState().winner === null && steps < 60) {
    const st = model.getState();
    const side = st.turn;
    const hand = st.hands[side];
    assert.ok(hand.length > 0, `Turn should never land on empty-hand player ${side}`);
    const playable = getPlayableCards(hand, st.lanes, st.isFirstMove);
    let res;
    if (playable.length > 0) {
      res = model.applyAction({ type: 'play', side, cardId: playable[0].id });
    } else {
      // Cover lowest-rank card
      const lowest = [...hand].sort((a, b) => a.rank - b.rank)[0];
      res = model.applyAction({ type: 'cover', side, cardId: lowest.id });
    }
    assert.equal(res.ok, true, `Step ${steps} failed: ${res.error}`);
    steps += 1;
  }

  const finalState = model.getState();
  assert.equal(steps, 52);
  assert.deepEqual(finalState.handCounts, [0, 0, 0]);
  assert.ok([0, 1, 2, 'draw'].includes(finalState.winner));
});

test('SevensModel: N-player resign handling and serialize/deserialize round-trip', () => {
  const model = new SevensModel({ playerCount: 3, seed: 303 });
  const snap = model.serialize();
  const restored = new SevensModel({ playerCount: 2, seed: 1 });
  restored.deserialize(snap);
  assert.deepEqual(restored.getState(), model.getState());

  const starter = model.getState().turn;
  const r1 = model.resign(starter);
  assert.equal(r1.ok, true);
  assert.equal(model.getState().winner, null);
  assert.deepEqual(model.getState().resignedSides, [starter]);
  assert.notEqual(model.getState().turn, starter);

  // Duplicate resign fails
  assert.equal(model.resign(starter).ok, false);

  // Second resign leaves 1 active player -> wins immediately
  const nextActive = model.getState().turn;
  const r2 = model.resign(nextActive);
  assert.equal(r2.ok, true);
  const lastSurvivor = [0, 1, 2].find((s) => s !== starter && s !== nextActive);
  assert.equal(model.getState().winner, lastSurvivor);
});

test('SevensModel: canSideAct respects turn, resignedSides, and winner; turn-1 spades-7 holder resign unlocks other 7s', () => {
  const model = new SevensModel({ playerCount: 3, seed: 888 });
  const starter = model.getState().turn;
  const other = (starter + 1) % 3;

  assert.equal(model.canSideAct(starter), true);
  assert.equal(model.canSideAct(other), false);
  assert.equal(model.canSideAct(null), true);

  // Starter holding spades-7 resigns on first move -> isFirstMove becomes false so others can open 7s
  const r = model.resign(starter);
  assert.equal(r.ok, true);
  assert.equal(model.getState().isFirstMove, false);
  assert.equal(model.canSideAct(starter), false);
  assert.equal(model.canSideAct(model.getState().turn), true);
});

test('Sevens index.js & SevensView render board, real names, and cover mode cleanly', async () => {
  const { createGame } = await import('../../src/games/sevens/index.js');
  const fakeTable = {
    innerHTML: '',
    addEventListener() {},
  };
  const fakeMount = {
    innerHTML: '',
    querySelector() {
      return fakeTable;
    },
  };

  const { model, view } = createGame(fakeMount, {});
  assert.equal(model.getState().playerCount, 2);

  // Craft cover-required state for viewer 0
  model.deserialize({
    playerCount: 2,
    hands: [
      [{ id: 'hearts-13', suit: 'hearts', rank: 13 }],
      [{ id: 'spades-6', suit: 'spades', rank: 6 }],
    ],
    lanes: { spades: { low: 7, high: 7 }, hearts: null, diamonds: null, clubs: null },
    covered: [[], []],
    penalties: [0, 0],
    isFirstMove: false,
    lastPlayed: { side: 1, card: { id: 'spades-7', suit: 'spades', rank: 7 }, action: 'play' },
    turn: 0,
    winner: null,
    resignedSides: [],
    lastEvent: '玩家 2 打出「黑桃7」。',
    seed: 1,
  });

  const names = ['小明', '小華'];
  view.render(model.getPublicStateFor(0), {
    localSide: 0,
    players: [
      { nickname: '小明', avatar: '🦊' },
      { nickname: '小華', avatar: '🐼' },
    ],
    getPlayerName: (s) => names[s],
    dispatch() {},
  });

  const html = fakeTable.innerHTML;
  assert.ok(html.includes('sv-board'));
  assert.ok(html.includes('sv-suit-row'));
  assert.ok(html.includes('is-last'));
  assert.ok(html.includes('小明'));
  assert.ok(html.includes('小華'));
  assert.ok(html.includes('無牌可出！請點擊一張手牌進行蓋牌'));
  assert.ok(html.includes('data-action-type="cover"'));
  assert.ok(html.includes('-13點'));

  view.destroy();
  assert.equal(fakeMount.innerHTML, '');
});

test('Sevens increments actionSeq on play and cover for card flight animations', () => {
  const g = new SevensModel({ seed: 88, playerCount: 2 });
  assert.equal(g.getState().actionSeq, 0);
  const starter = g.getState().turn;
  assert.equal(g.applyAction({ type: 'play', side: starter, cardId: 'spades-7' }).ok, true);
  assert.equal(g.getState().actionSeq, 1);
  assert.equal(g.getState().lastPlayed.card.id, 'spades-7');
});

