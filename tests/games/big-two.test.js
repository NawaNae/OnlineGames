import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIG_TWO_VALID_PLAYER_COUNTS,
  BigTwoModel,
  getBigTwoCardStrength,
  evaluateBigTwoHand,
  canBeatBigTwo,
} from '../../src/games/big-two/BigTwoModel.js';

const c = (suit, rank) => ({ id: `${suit}-${rank}`, suit, rank });

test('BigTwo card strength follows Taiwanese Big Two rank (3..A..2) and suit (♣<♦<♥<♠) order', () => {
  assert.equal(getBigTwoCardStrength(c('clubs', 3)), 0);
  assert.equal(getBigTwoCardStrength(c('diamonds', 3)), 1);
  assert.equal(getBigTwoCardStrength(c('hearts', 3)), 2);
  assert.equal(getBigTwoCardStrength(c('spades', 3)), 3);
  assert.equal(getBigTwoCardStrength(c('clubs', 4)), 4);
  assert.equal(getBigTwoCardStrength(c('spades', 13)), 43);
  assert.equal(getBigTwoCardStrength(c('clubs', 1)), 44);
  assert.equal(getBigTwoCardStrength(c('spades', 1)), 47);
  assert.equal(getBigTwoCardStrength(c('clubs', 2)), 48);
  assert.equal(getBigTwoCardStrength(c('spades', 2)), 51);
});

test('BigTwo evaluates singles, pairs, and rejects invalid card counts / non-combos', () => {
  const s3 = evaluateBigTwoHand([c('clubs', 3)]);
  assert.equal(s3.type, 'single');
  assert.equal(s3.label, '單張');
  assert.equal(s3.key, 0);

  const pairA = evaluateBigTwoHand([c('clubs', 1), c('spades', 1)]);
  assert.equal(pairA.type, 'pair');
  assert.equal(pairA.label, '對子');
  assert.equal(pairA.key, getBigTwoCardStrength(c('spades', 1)));

  assert.equal(evaluateBigTwoHand([]), null);
  assert.equal(evaluateBigTwoHand([c('clubs', 3), c('clubs', 4)]), null);
  assert.equal(evaluateBigTwoHand([c('clubs', 5), c('diamonds', 5), c('hearts', 5)]), null);
  assert.equal(evaluateBigTwoHand([c('clubs', 5), c('diamonds', 5), c('hearts', 5), c('spades', 5)]), null);

  // Pure flush (non-straight) is invalid in Taiwanese Big Two
  const pureFlush = evaluateBigTwoHand([
    c('spades', 3), c('spades', 5), c('spades', 7), c('spades', 9), c('spades', 11),
  ]);
  assert.equal(pureFlush, null);
});

test('BigTwo evaluates Taiwanese straights ordering and rejects illegal wrap straights', () => {
  const sA2345Low = evaluateBigTwoHand([
    c('spades', 1), c('spades', 2), c('hearts', 3), c('diamonds', 4), c('clubs', 5),
  ]);
  const sA2345High = evaluateBigTwoHand([
    c('clubs', 1), c('clubs', 2), c('hearts', 3), c('diamonds', 4), c('spades', 5),
  ]);
  const s34567 = evaluateBigTwoHand([
    c('clubs', 3), c('diamonds', 4), c('hearts', 5), c('spades', 6), c('clubs', 7),
  ]);
  const s9TJQK = evaluateBigTwoHand([
    c('clubs', 9), c('diamonds', 10), c('hearts', 11), c('spades', 12), c('spades', 13),
  ]);
  const sTJQKA = evaluateBigTwoHand([
    c('clubs', 10), c('diamonds', 11), c('hearts', 12), c('spades', 13), c('clubs', 1),
  ]);
  const s23456Low = evaluateBigTwoHand([
    c('clubs', 2), c('diamonds', 3), c('hearts', 4), c('spades', 5), c('spades', 6),
  ]);
  const s23456High = evaluateBigTwoHand([
    c('spades', 2), c('clubs', 3), c('clubs', 4), c('clubs', 5), c('clubs', 6),
  ]);

  for (const combo of [sA2345Low, sA2345High, s34567, s9TJQK, sTJQKA, s23456Low, s23456High]) {
    assert.equal(combo.type, 'straight');
    assert.equal(combo.label, '順子');
  }

  // Ordering: A-2-3-4-5(♣5) < A-2-3-4-5(♠5) < 3-4-5-6-7 < 9-10-J-Q-K < 10-J-Q-K-A < 2-3-4-5-6(♣2) < 2-3-4-5-6(♠2)
  assert.ok(canBeatBigTwo(sA2345High, sA2345Low));
  assert.ok(!canBeatBigTwo(sA2345Low, sA2345High));
  assert.ok(canBeatBigTwo(s34567, sA2345High));
  assert.ok(canBeatBigTwo(s9TJQK, s34567));
  assert.ok(canBeatBigTwo(sTJQKA, s9TJQK));
  assert.ok(canBeatBigTwo(s23456Low, sTJQKA));
  assert.ok(canBeatBigTwo(s23456High, s23456Low));

  // Illegal wrap straights
  assert.equal(evaluateBigTwoHand([c('clubs', 11), c('diamonds', 12), c('hearts', 13), c('spades', 1), c('clubs', 2)]), null);
  assert.equal(evaluateBigTwoHand([c('clubs', 12), c('diamonds', 13), c('hearts', 1), c('spades', 2), c('clubs', 3)]), null);
  assert.equal(evaluateBigTwoHand([c('clubs', 13), c('diamonds', 1), c('hearts', 2), c('spades', 3), c('clubs', 4)]), null);
});

test('BigTwo evaluates full house, four of a kind, straight flush and monster beating rules', () => {
  const single2S = evaluateBigTwoHand([c('spades', 2)]);
  const pair2 = evaluateBigTwoHand([c('hearts', 2), c('spades', 2)]);
  const straight23456 = evaluateBigTwoHand([
    c('spades', 2), c('diamonds', 3), c('hearts', 4), c('clubs', 5), c('clubs', 6),
  ]);
  const fhAces = evaluateBigTwoHand([
    c('clubs', 1), c('diamonds', 1), c('hearts', 1), c('clubs', 13), c('spades', 13),
  ]);
  const fhTwos = evaluateBigTwoHand([
    c('clubs', 2), c('diamonds', 2), c('hearts', 2), c('clubs', 3), c('spades', 3),
  ]);
  const quad3 = evaluateBigTwoHand([
    c('clubs', 3), c('diamonds', 3), c('hearts', 3), c('spades', 3), c('clubs', 4),
  ]);
  const quad2 = evaluateBigTwoHand([
    c('clubs', 2), c('diamonds', 2), c('hearts', 2), c('spades', 2), c('clubs', 3),
  ]);
  const sfA2345 = evaluateBigTwoHand([
    c('clubs', 1), c('clubs', 2), c('clubs', 3), c('clubs', 4), c('clubs', 5),
  ]);
  const sf23456 = evaluateBigTwoHand([
    c('spades', 2), c('spades', 3), c('spades', 4), c('spades', 5), c('spades', 6),
  ]);

  assert.equal(fhAces.type, 'full_house');
  assert.equal(fhAces.label, '葫蘆');
  assert.equal(quad3.type, 'four_of_a_kind');
  assert.equal(quad3.label, '鐵支');
  assert.equal(sfA2345.type, 'straight_flush');
  assert.equal(sfA2345.label, '同花順');

  // Non-monster comparison
  assert.ok(canBeatBigTwo(fhTwos, fhAces));
  assert.ok(!canBeatBigTwo(fhAces, fhTwos));
  assert.ok(!canBeatBigTwo(fhTwos, straight23456));
  assert.ok(!canBeatBigTwo(pair2, single2S));
  assert.ok(canBeatBigTwo(single2S, null));
  assert.ok(!canBeatBigTwo(null, null));

  // Four of a kind monster rules
  assert.ok(canBeatBigTwo(quad3, single2S));
  assert.ok(canBeatBigTwo(quad3, pair2));
  assert.ok(canBeatBigTwo(quad3, straight23456));
  assert.ok(canBeatBigTwo(quad3, fhTwos));
  assert.ok(canBeatBigTwo(quad2, quad3));
  assert.ok(!canBeatBigTwo(quad3, quad2));
  assert.ok(!canBeatBigTwo(fhTwos, quad3));

  // Straight flush monster rules
  assert.ok(canBeatBigTwo(sfA2345, single2S));
  assert.ok(canBeatBigTwo(sfA2345, pair2));
  assert.ok(canBeatBigTwo(sfA2345, fhTwos));
  assert.ok(canBeatBigTwo(sfA2345, quad2));
  assert.ok(!canBeatBigTwo(quad2, sfA2345));
  assert.ok(canBeatBigTwo(sf23456, sfA2345));
  assert.ok(!canBeatBigTwo(sfA2345, sf23456));
});

test('BigTwo deals 13 cards per player deterministically for 2, 3, and 4 players and picks smallest card holder as starter', () => {
  assert.deepEqual([...BIG_TWO_VALID_PLAYER_COUNTS], [2, 3, 4]);

  const g4a = new BigTwoModel({ seed: 42, playerCount: 4 });
  const g4b = new BigTwoModel({ seed: 42, playerCount: 4 });
  assert.deepEqual(g4a.serialize(), g4b.serialize());

  const s4 = g4a.getState();
  assert.equal(s4.playerCount, 4);
  assert.deepEqual(s4.handCounts, [13, 13, 13, 13]);
  assert.equal(s4.starterCardId, 'clubs-3');
  assert.equal(s4.mustIncludeStarter, true);
  assert.ok(s4.hands[s4.turn].some((card) => card.id === 'clubs-3'));
  assert.equal(s4.tablePlay, null);
  assert.deepEqual(s4.passedSides, []);
  assert.equal(s4.winner, null);
  assert.deepEqual(s4.sideLabels, ['玩家 1', '玩家 2', '玩家 3', '玩家 4']);
  assert.ok(typeof s4.turnBannerText === 'string' && s4.turnBannerText.length > 0);
  assert.ok(typeof s4.turnBannerSub === 'string' && s4.turnBannerSub.length > 0);

  // 2-player and 3-player still deal 13 each and choose global min strength card
  for (const n of [2, 3]) {
    const g = new BigTwoModel({ seed: 99 + n, playerCount: n });
    const st = g.getState();
    assert.equal(st.playerCount, n);
    assert.equal(st.hands.length, n);
    for (const h of st.hands) assert.equal(h.length, 13);
    const allCards = st.hands.flat();
    const minCard = allCards.reduce((best, cur) => (
      getBigTwoCardStrength(cur) < getBigTwoCardStrength(best) ? cur : best
    ));
    assert.equal(st.starterCardId, minCard.id);
    assert.ok(st.hands[st.turn].some((card) => card.id === minCard.id));
  }
});

test('BigTwo enforces first-play starter card, beating, pass cycle free lead, and winning', () => {
  const model = new BigTwoModel({ seed: 1, playerCount: 3 });
  const data = model.serialize();
  data.hands = [
    [c('clubs', 3), c('diamonds', 6), c('spades', 2)],
    [c('diamonds', 3), c('hearts', 8)],
    [c('spades', 3), c('clubs', 9)],
  ];
  data.starterCardId = 'clubs-3';
  data.mustIncludeStarter = true;
  data.turn = 0;
  data.tablePlay = null;
  data.passedSides = [];
  data.winner = null;
  data.resignedSides = [];
  model.deserialize(data);

  // Cannot pass on free lead / first turn
  assert.equal(model.applyAction({ type: 'pass', side: 0 }).ok, false);

  // First play without starterCardId rejected
  assert.equal(model.applyAction({ type: 'play', side: 0, cardIds: ['diamonds-6'] }).ok, false);

  // Out-of-turn play rejected
  assert.equal(model.applyAction({ type: 'play', side: 1, cardIds: ['diamonds-3'] }).ok, false);

  // Valid first play with clubs-3
  assert.equal(model.applyAction({ type: 'play', side: 0, cardIds: ['clubs-3'] }).ok, true);
  let st = model.getState();
  assert.equal(st.mustIncludeStarter, false);
  assert.equal(st.turn, 1);
  assert.equal(st.tablePlay.side, 0);
  assert.equal(st.tablePlay.combo.type, 'single');
  assert.equal(st.handCounts[0], 2);

  // Player 1 passes
  assert.equal(model.applyAction({ type: 'pass', side: 1 }).ok, true);
  st = model.getState();
  assert.deepEqual(st.passedSides, [1]);
  assert.equal(st.turn, 2);

  // Player 2 tries to beat clubs-3 with spades-3 -> ok! Clears passedSides
  assert.equal(model.applyAction({ type: 'play', side: 2, cardIds: ['spades-3'] }).ok, true);
  st = model.getState();
  assert.deepEqual(st.passedSides, []);
  assert.equal(st.tablePlay.side, 2);
  assert.equal(st.turn, 0);

  // Player 0 plays spades-2 -> beats spades-3
  assert.equal(model.applyAction({ type: 'play', side: 0, cardIds: ['spades-2'] }).ok, true);
  assert.equal(model.getState().turn, 1);

  // Player 1 and Player 2 pass -> Player 0 gets fresh free lead
  assert.equal(model.applyAction({ type: 'pass', side: 1 }).ok, true);
  assert.equal(model.getState().turn, 2);
  assert.equal(model.applyAction({ type: 'pass', side: 2 }).ok, true);

  st = model.getState();
  assert.equal(st.tablePlay, null);
  assert.deepEqual(st.passedSides, []);
  assert.equal(st.turn, 0);

  // Player 0 cannot pass on fresh free lead
  assert.equal(model.applyAction({ type: 'pass', side: 0 }).ok, false);

  // Player 0 plays last card diamonds-6 -> wins!
  assert.equal(model.applyAction({ type: 'play', side: 0, cardIds: ['diamonds-6'] }).ok, true);
  st = model.getState();
  assert.equal(st.winner, 0);
  assert.equal(st.handCounts[0], 0);
  assert.equal(model.canSideAct(1), false);
  assert.equal(model.applyAction({ type: 'pass', side: 1 }).ok, false);
});

test('BigTwo handles resign cleanly when tablePlay.side or current turn resigns', () => {
  const model = new BigTwoModel({ seed: 7, playerCount: 3 });
  const data = model.serialize();
  data.hands = [
    [c('clubs', 3), c('spades', 2)],
    [c('diamonds', 4), c('hearts', 5)],
    [c('clubs', 6), c('spades', 7)],
  ];
  data.starterCardId = 'clubs-3';
  data.mustIncludeStarter = true;
  data.turn = 0;
  data.tablePlay = null;
  data.passedSides = [];
  data.winner = null;
  data.resignedSides = [];
  model.deserialize(data);

  // Player 0 plays clubs-3, turn -> 1
  assert.equal(model.applyAction({ type: 'play', side: 0, cardIds: ['clubs-3'] }).ok, true);
  assert.equal(model.getState().tablePlay.side, 0);

  // Player 0 (tablePlay.side) resigns -> tablePlay cleared so Player 1 gets clean free lead
  assert.equal(model.resign(0).ok, true);
  let st = model.getState();
  assert.equal(st.winner, null);
  assert.deepEqual(st.resignedSides, [0]);
  assert.equal(st.tablePlay, null);
  assert.equal(st.turn, 1);

  // Player 1 plays diamonds-4, turn -> 2 (skipping resigned 0)
  assert.equal(model.applyAction({ type: 'play', side: 1, cardIds: ['diamonds-4'] }).ok, true);
  assert.equal(model.getState().turn, 2);

  // Player 2 resigns -> only Player 1 active -> Player 1 wins!
  assert.equal(model.resign(2).ok, true);
  st = model.getState();
  assert.equal(st.winner, 1);
  assert.equal(model.resign(1).ok, false);
});

test('BigTwo masks opponent hands in getPublicStateFor and reveals on null viewer or game end', () => {
  const model = new BigTwoModel({ seed: 123, playerCount: 3 });
  const pub0 = model.getPublicStateFor(0);
  assert.equal(pub0.hands[0][0].hidden, undefined);
  assert.equal(pub0.hands[0].length, 13);
  assert.equal(pub0.hands[1][0].hidden, true);
  assert.equal(pub0.hands[1].length, 13);
  assert.equal(pub0.hands[2][0].hidden, true);

  // Spectator (-1) sees all hands hidden
  const pubSpec = model.getPublicStateFor(-1);
  for (let s = 0; s < 3; s += 1) {
    assert.equal(pubSpec.hands[s][0].hidden, true);
  }

  // Local hotseat (null) sees full state
  const pubLocal = model.getPublicStateFor(null);
  assert.equal(pubLocal.hands[1][0].hidden, undefined);

  // After winner is decided, all hands are revealed even for seated viewer
  model.resign(1);
  model.resign(2);
  const pubEnded = model.getPublicStateFor(0);
  assert.equal(pubEnded.winner, 0);
  assert.equal(pubEnded.hands[1][0].hidden, undefined);
});

test('BigTwo serialize/deserialize roundtrip preserves full state', () => {
  const m1 = new BigTwoModel({ seed: 777, playerCount: 4 });
  const startTurn = m1.getState().turn;
  const starterId = m1.getState().starterCardId;
  assert.equal(m1.applyAction({ type: 'play', side: startTurn, cardIds: [starterId] }).ok, true);
  const nextTurn = m1.getState().turn;
  assert.equal(m1.applyAction({ type: 'pass', side: nextTurn }).ok, true);

  const snap = m1.serialize();
  const m2 = new BigTwoModel({ seed: 1, playerCount: 2 });
  m2.deserialize(snap);
  assert.deepEqual(m2.serialize(), snap);
  assert.deepEqual(m2.getState(), m1.getState());
});

test('BigTwo handles starter resign before first play and monster combos in live turns', () => {
  const model = new BigTwoModel({ seed: 5, playerCount: 3 });
  const data = model.serialize();
  data.hands = [
    [c('clubs', 3), c('spades', 2)],
    [c('clubs', 4), c('diamonds', 4), c('hearts', 4), c('spades', 4), c('clubs', 9), c('spades', 1)],
    [c('hearts', 2), c('hearts', 3), c('hearts', 4), c('hearts', 5), c('hearts', 6), c('diamonds', 9)],
  ];
  data.starterCardId = 'clubs-3';
  data.mustIncludeStarter = true;
  data.turn = 0;
  data.tablePlay = null;
  data.passedSides = [];
  data.winner = null;
  data.resignedSides = [];
  model.deserialize(data);

  // Starter (0) resigns before playing first card -> mustIncludeStarter cleared, turn moves to 1
  assert.equal(model.resign(0).ok, true);
  let st = model.getState();
  assert.equal(st.mustIncludeStarter, false);
  assert.equal(st.turn, 1);

  // Player 1 plays single A♠
  assert.equal(model.applyAction({ type: 'play', side: 1, cardIds: ['spades-1'] }).ok, true);
  // Player 2 bombs single A♠ with straight flush 2-3-4-5-6♥!
  assert.equal(
    model.applyAction({
      type: 'play',
      side: 2,
      cardIds: ['hearts-2', 'hearts-3', 'hearts-4', 'hearts-5', 'hearts-6'],
    }).ok,
    true,
  );
  st = model.getState();
  assert.equal(st.tablePlay.combo.type, 'straight_flush');
  assert.equal(st.turn, 1);

  // Player 1 cannot beat straight flush with four of a kind
  assert.equal(
    model.applyAction({
      type: 'play',
      side: 1,
      cardIds: ['clubs-4', 'diamonds-4', 'hearts-4', 'spades-4', 'clubs-9'],
    }).ok,
    false,
  );
});

test('BigTwo index createGame initializes 2-player model and renders view cleanly', async () => {
  const { createGame } = await import('../../src/games/big-two/index.js');
  const tableMock = {
    innerHTML: '',
    addEventListener() {},
  };
  const mountMock = {
    innerHTML: '',
    querySelector(sel) {
      return sel === '#bt-table' ? tableMock : null;
    },
  };

  const { model, view } = createGame(mountMock, {});
  assert.equal(model.getState().playerCount, 2);

  view.render(model.getPublicStateFor(0), {
    localSide: 0,
    players: [
      { nickname: '小明', avatar: '🦊' },
      { nickname: '阿華', avatar: '🐼' },
    ],
    getPlayerName: (s) => (s === 0 ? '小明' : '阿華'),
    dispatch: () => ({ ok: true }),
  });

  assert.ok(tableMock.innerHTML.includes('小明'));
  assert.ok(tableMock.innerHTML.includes('阿華'));
  assert.ok(tableMock.innerHTML.includes('自由出牌回合 — 可出任意合法牌型'));
  assert.ok(tableMock.innerHTML.includes('data-action="play"'));
  assert.ok(tableMock.innerHTML.includes('data-action="pass"'));
  assert.ok(tableMock.innerHTML.includes('data-action="clear"'));
  assert.ok(tableMock.innerHTML.includes('data-action="toggle-sort"'));

  view.destroy();
  assert.equal(mountMock.innerHTML, '');
});

test('BigTwo records actionSeq and lastMove for card flight trajectories', () => {
  const g = new BigTwoModel({ seed: 77, playerCount: 2 });
  const init = g.getState();
  assert.equal(init.actionSeq, 0);
  assert.equal(init.lastMove, null);

  const starter = init.turn;
  const starterId = init.starterCardId;
  assert.equal(g.applyAction({ type: 'play', side: starter, cardIds: [starterId] }).ok, true);
  const s1 = g.getState();
  assert.equal(s1.actionSeq, 1);
  assert.equal(s1.lastMove.type, 'play');
  assert.equal(s1.lastMove.side, starter);
  assert.equal(s1.lastMove.cards[0].id, starterId);

  const copy = new BigTwoModel({ seed: 1 });
  copy.deserialize(g.serialize());
  assert.equal(copy.getState().actionSeq, 1);
  assert.equal(copy.getState().lastMove.cards[0].id, starterId);
});
