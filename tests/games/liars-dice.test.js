import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LD_VALID_PLAYER_COUNTS,
  isValidHigherBid,
  countMatchingDice,
  LiarsDiceModel,
} from '../../src/games/liars-dice/LiarsDiceModel.js';
import { createGame } from '../../src/games/liars-dice/index.js';

test('LD_VALID_PLAYER_COUNTS supports 2 to 6 players', () => {
  assert.deepEqual([...LD_VALID_PLAYER_COUNTS], [2, 3, 4, 5, 6]);
});

test('isValidHigherBid enforces strict quantity/face progression and bounds', () => {
  assert.equal(isValidHigherBid(null, { quantity: 1, face: 2 }, 10).ok, true);
  assert.equal(isValidHigherBid(null, { quantity: 0, face: 2 }, 10).ok, false);
  assert.equal(isValidHigherBid(null, { quantity: 11, face: 2 }, 10).ok, false);
  assert.equal(isValidHigherBid(null, { quantity: 2, face: 7 }, 10).ok, false);

  const prev = { quantity: 3, face: 4 };
  assert.equal(isValidHigherBid(prev, { quantity: 3, face: 4 }, 10).ok, false);
  assert.equal(isValidHigherBid(prev, { quantity: 3, face: 3 }, 10).ok, false);
  assert.equal(isValidHigherBid(prev, { quantity: 3, face: 5 }, 10).ok, true);
  assert.equal(isValidHigherBid(prev, { quantity: 4, face: 1 }, 10).ok, true);
  assert.equal(isValidHigherBid(prev, { quantity: 2, face: 6 }, 10).ok, false);
});

test('countMatchingDice counts direct matches and wild 1s accurately, respecting broken wild (齋局)', () => {
  const hands = [
    [1, 2, 5, 5, 6],
    [1, 1, 3, 4, 5],
  ];

  // Wild 1s active for face 5 -> three 5s + three 1s = 6
  const withWild = countMatchingDice(hands, 5, { wildOnes: true, onesBroken: false });
  assert.equal(withWild.wildActive, true);
  assert.equal(withWild.directCount, 3);
  assert.equal(withWild.wildCount, 3);
  assert.equal(withWild.total, 6);
  assert.deepEqual(withWild.perSide[0].directIndices, [2, 3]);
  assert.deepEqual(withWild.perSide[0].wildIndices, [0]);
  assert.deepEqual(withWild.perSide[1].directIndices, [4]);
  assert.deepEqual(withWild.perSide[1].wildIndices, [0, 1]);

  // Wild broken (齋局) -> only direct 5s = 3
  const broken = countMatchingDice(hands, 5, { wildOnes: true, onesBroken: true });
  assert.equal(broken.wildActive, false);
  assert.equal(broken.directCount, 3);
  assert.equal(broken.wildCount, 0);
  assert.equal(broken.total, 3);

  // Bidding 1s directly -> never double-counted as wild
  const onesBid = countMatchingDice(hands, 1, { wildOnes: true, onesBroken: true });
  assert.equal(onesBid.wildActive, false);
  assert.equal(onesBid.directCount, 3);
  assert.equal(onesBid.wildCount, 0);
  assert.equal(onesBid.total, 3);

  // Wild disabled option -> only direct matches
  const noWild = countMatchingDice(hands, 5, { wildOnes: false, onesBroken: false });
  assert.equal(noWild.wildActive, false);
  assert.equal(noWild.total, 3);
});

test('LiarsDiceModel initializes deterministically by seed and masks opponent dice in getPublicStateFor', () => {
  const m1 = new LiarsDiceModel({ playerCount: 3, startingDice: 5, seed: 2026 });
  const m2 = new LiarsDiceModel({ playerCount: 3, startingDice: 5, seed: 2026 });
  assert.deepEqual(m1.getState().hands, m2.getState().hands);
  assert.equal(m1.getState().phase, 'bidding');
  assert.equal(m1.getState().rollSeq, 1);

  // Fog-of-war: side 0 sees own dice, sides 1 & 2 are masked with null
  const pub0 = m1.getPublicStateFor(0);
  assert.equal(pub0.hands[0].every((v) => Number.isInteger(v) && v >= 1 && v <= 6), true);
  assert.deepEqual(pub0.hands[1], [null, null, null, null, null]);
  assert.deepEqual(pub0.hands[2], [null, null, null, null, null]);

  // Spectator (-1) sees all dice masked during bidding
  const pubSpec = m1.getPublicStateFor(-1);
  assert.deepEqual(pubSpec.hands[0], [null, null, null, null, null]);
  assert.deepEqual(pubSpec.hands[1], [null, null, null, null, null]);
});

test('LiarsDiceModel handles bidding, breaking wild 1s, challenge resolution, and nextRound', () => {
  const m = new LiarsDiceModel({ playerCount: 2, startingDice: 3, wildOnes: true, seed: 42 });
  // Deterministic controlled hands for testing exact outcomes
  m.hands = [
    [1, 4, 4],
    [2, 3, 4],
  ];

  // Cannot challenge before any bid
  assert.equal(m.applyAction({ type: 'challenge', side: 0 }).ok, false);

  // Side 0 bids 4 of 4s (with wild 1 active: three 4s + one 1 = 4 -> TRUE bid!)
  assert.equal(m.applyAction({ type: 'bid', side: 0, quantity: 4, face: 4 }).ok, true);
  assert.equal(m.getState().turn, 1);
  assert.equal(m.getState().onesBroken, false);

  // Side 1 challenges -> actual is 4 >= 4 -> challenger (side 1) loses 1 die!
  const res = m.applyAction({ type: 'challenge', side: 1 });
  assert.equal(res.ok, true);
  const st = m.getState();
  assert.equal(st.phase, 'reveal');
  assert.equal(st.diceCounts[0], 3);
  assert.equal(st.diceCounts[1], 2);
  assert.equal(st.lastReveal.outcome, 'caller_loses');
  assert.equal(st.lastReveal.loserSide, 1);
  assert.equal(st.lastReveal.directCount, 3);
  assert.equal(st.lastReveal.wildCount, 1);
  assert.equal(st.lastReveal.actualCount, 4);
  assert.ok(st.lastReveal.reasonMath.includes('4'));

  // During reveal, all hands are public even for viewerSide 0 / 1 / spectator
  const pub1 = m.getPublicStateFor(1);
  assert.deepEqual(pub1.hands[0], [1, 4, 4]);
  assert.deepEqual(pub1.hands[1], [2, 3, 4]);

  // Next round starts with loser (side 1) and rolls new dice (3 for side 0, 2 for side 1)
  assert.equal(m.applyAction({ type: 'nextRound' }).ok, true);
  const st2 = m.getState();
  assert.equal(st2.phase, 'bidding');
  assert.equal(st2.round, 2);
  assert.equal(st2.turn, 1);
  assert.equal(st2.hands[0].length, 3);
  assert.equal(st2.hands[1].length, 2);
  assert.equal(st2.rollSeq, 2);
});

test('LiarsDiceModel breaks wild 1s when face 1 is bid and catches bluffs accurately', () => {
  const m = new LiarsDiceModel({ playerCount: 2, startingDice: 3, wildOnes: true, seed: 77 });
  m.hands = [
    [1, 1, 5],
    [2, 5, 6],
  ];

  // Side 0 bids 2 of 1s -> breaks wild (齋局)!
  assert.equal(m.applyAction({ type: 'bid', side: 0, quantity: 2, face: 1 }).ok, true);
  assert.equal(m.getState().onesBroken, true);

  // Side 1 bids 3 of 5s (in 齋局, 1s are NO LONGER wild! Actual 5s = only 2, NOT 4!)
  assert.equal(m.applyAction({ type: 'bid', side: 1, quantity: 3, face: 5 }).ok, true);

  // Side 0 challenges -> actual 5s = 2 < 3 -> bidder (side 1) caught bluffing!
  assert.equal(m.applyAction({ type: 'challenge', side: 0 }).ok, true);
  const st = m.getState();
  assert.equal(st.lastReveal.wildActive, false);
  assert.equal(st.lastReveal.directCount, 2);
  assert.equal(st.lastReveal.wildCount, 0);
  assert.equal(st.lastReveal.actualCount, 2);
  assert.equal(st.lastReveal.outcome, 'bidder_loses');
  assert.equal(st.lastReveal.loserSide, 1);
  assert.equal(st.diceCounts[1], 2);
});

test('LiarsDiceModel supports Spot On (剛好) hit and miss, plus elimination & victory', () => {
  const m = new LiarsDiceModel({ playerCount: 2, startingDice: 3, wildOnes: false, allowSpotOn: true, seed: 11 });
  m.diceCounts = [1, 2];
  m.hands = [[6], [6, 3]];

  // Side 0 bids 2 of 6s (exact match!)
  assert.equal(m.applyAction({ type: 'bid', side: 0, quantity: 2, face: 6 }).ok, true);

  // Side 1 calls Spot On -> exact hit! Bidder (side 0) loses last die (eliminated!), side 1 regains 1 die (2 -> 3) and WINS!
  assert.equal(m.applyAction({ type: 'spotOn', side: 1 }).ok, true);
  const st = m.getState();
  assert.equal(st.lastReveal.outcome, 'spot_on_hit');
  assert.equal(st.lastReveal.loserSide, 0);
  assert.equal(st.lastReveal.gainedSide, 1);
  assert.equal(st.lastReveal.eliminatedSide, 0);
  assert.equal(st.diceCounts[0], 0);
  assert.equal(st.diceCounts[1], 3);
  assert.equal(st.winner, 1);
});

test('LiarsDiceModel Spot On miss penalizes caller, and Spot On disabled rejects action', () => {
  const m = new LiarsDiceModel({ playerCount: 2, startingDice: 3, wildOnes: false, allowSpotOn: false, seed: 12 });
  assert.equal(m.applyAction({ type: 'bid', side: 0, quantity: 1, face: 2 }).ok, true);
  assert.equal(m.applyAction({ type: 'spotOn', side: 1 }).ok, false);

  const m2 = new LiarsDiceModel({ playerCount: 2, startingDice: 3, wildOnes: false, allowSpotOn: true, seed: 12 });
  m2.hands = [[2, 2, 3], [2, 4, 5]];
  assert.equal(m2.applyAction({ type: 'bid', side: 0, quantity: 2, face: 2 }).ok, true);
  // Actual 2s = 3 !== 2 -> caller (side 1) misses spotOn and loses 1 die!
  assert.equal(m2.applyAction({ type: 'spotOn', side: 1 }).ok, true);
  assert.equal(m2.getState().lastReveal.outcome, 'caller_loses');
  assert.equal(m2.getState().diceCounts[1], 2);
});

test('LiarsDiceModel serialize/deserialize roundtrip and resign handling', () => {
  const m = new LiarsDiceModel({ playerCount: 3, startingDice: 3, seed: 99 });
  assert.equal(m.applyAction({ type: 'bid', side: 0, quantity: 2, face: 3 }).ok, true);

  const snap = m.serialize();
  const clone = new LiarsDiceModel();
  clone.deserialize(snap);
  assert.deepEqual(clone.getState(), m.getState());

  assert.equal(clone.resign(1).ok, true);
  assert.equal(clone.getState().winner, null);
  assert.equal(clone.getState().turn, 2);

  assert.equal(clone.resign(2).ok, true);
  assert.equal(clone.getState().winner, 0);
});

test('LiarsDice createGame factory instantiates model and renders view cleanly', () => {
  const mount = {
    innerHTML: '',
    querySelector: () => ({
      innerHTML: '',
      addEventListener: () => {},
      querySelector: () => null,
    }),
  };
  const { model, view } = createGame(mount, {});
  assert.equal(model.gameId, 'liars-dice');
  view.render(model.getPublicStateFor(null), {
    localSide: null,
    players: [
      { side: 0, nickname: '玩家A', avatar: '🦊', isSelf: true },
      { side: 1, nickname: '玩家B', avatar: '🐼', isSelf: false },
    ],
    getPlayerName: (s) => (s === 0 ? '玩家A' : '玩家B'),
    dispatch: () => ({ ok: true }),
    motionMode: 'reduced',
    roomPhase: 'playing',
  });
  view.destroy();
});
