import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HeartAttackModel,
  HA_VALID_PLAYER_COUNTS,
  evaluateSlapCondition,
} from '../../src/games/heart-attack/HeartAttackModel.js';
import { createGame } from '../../src/games/heart-attack/index.js';

function makeCard(suit, rank) {
  return { id: `${suit}-${rank}`, suit, rank };
}

function makeStubMount() {
  const listeners = new Map();
  const tableStub = {
    innerHTML: '',
    addEventListener(type, fn) { listeners.set(type, fn); },
    removeEventListener(type) { listeners.delete(type); },
    querySelectorAll() { return []; },
    querySelector() { return null; },
  };
  return {
    innerHTML: '',
    querySelector(sel) {
      return sel === '#ha-table' ? tableStub : null;
    },
    tableStub,
    listeners,
  };
}

test('HA_VALID_PLAYER_COUNTS supports 2 to 6 players and deals 52 unique cards deterministically', () => {
  assert.deepEqual([...HA_VALID_PLAYER_COUNTS], [2, 3, 4, 5, 6]);

  for (const count of HA_VALID_PLAYER_COUNTS) {
    const m1 = new HeartAttackModel({ playerCount: count, seed: 4242 });
    const m2 = new HeartAttackModel({ playerCount: count, seed: 4242 });
    const s1 = m1.getState();
    const s2 = m2.getState();

    assert.equal(s1.playerCount, count);
    assert.deepEqual(s1.hands, s2.hands);

    const allIds = s1.hands.flat().map((c) => c.id);
    assert.equal(allIds.length, 52);
    assert.equal(new Set(allIds).size, 52);

    const maxDiff = Math.max(...s1.handCounts) - Math.min(...s1.handCounts);
    assert.ok(maxDiff <= 1, `expected balanced deal for ${count} players`);
    assert.equal(s1.calledRank, 0);
    assert.equal(s1.centerPile.length, 0);
    assert.equal(s1.winner, null);
  }
});

test('evaluateSlapCondition detects classic rank match, double, and sandwich options accurately', () => {
  assert.deepEqual(evaluateSlapCondition([], 1, {}), { matched: false, reason: null });

  const pile1 = [makeCard('hearts', 1)];
  assert.deepEqual(evaluateSlapCondition(pile1, 1, {}), { matched: true, reason: 'rank' });
  assert.deepEqual(evaluateSlapCondition(pile1, 2, {}), { matched: false, reason: null });

  // Double match (consecutive same rank)
  const pileDouble = [makeCard('hearts', 7), makeCard('spades', 7)];
  assert.deepEqual(evaluateSlapCondition(pileDouble, 2, { enableDoubleMatch: false }), { matched: false, reason: null });
  assert.deepEqual(evaluateSlapCondition(pileDouble, 2, { enableDoubleMatch: true }), { matched: true, reason: 'double' });

  // Sandwich match (same rank as 2 cards ago)
  const pileSandwich = [makeCard('clubs', 5), makeCard('diamonds', 9), makeCard('hearts', 5)];
  assert.deepEqual(evaluateSlapCondition(pileSandwich, 3, { enableSandwich: false }), { matched: false, reason: null });
  assert.deepEqual(evaluateSlapCondition(pileSandwich, 3, { enableSandwich: true }), { matched: true, reason: 'sandwich' });

  // Classic rank match takes priority over double/sandwich
  assert.deepEqual(
    evaluateSlapCondition(pileDouble, 7, { enableDoubleMatch: true }),
    { matched: true, reason: 'rank' },
  );
});

test('HeartAttackModel flip advances calledRank 1..13->1, rotates turns, and increments seqs', () => {
  const model = new HeartAttackModel({ playerCount: 2, seed: 100 });
  // Ensure no accidental empty-hand win or match by stacking controlled non-matching hands
  model.hands = [
    Array.from({ length: 15 }, (_, i) => makeCard('spades', ((i + 5) % 13) + 1)),
    Array.from({ length: 15 }, (_, i) => makeCard('hearts', ((i + 8) % 13) + 1)),
  ];

  for (let step = 1; step <= 14; step += 1) {
    const expectedSide = (step - 1) % 2;
    const expectedCall = ((step - 1) % 13) + 1;
    assert.equal(model.turn, expectedSide);

    const res = model.applyAction({ type: 'flip', side: expectedSide });
    assert.equal(res.ok, true);
    assert.equal(model.calledRank, expectedCall);
    assert.equal(model.centerPile.length, step);
    assert.equal(model.pileSeq, step);
    assert.equal(model.actionSeq, step);
  }
  assert.equal(model.calledRank, 1, '14th flip wraps calledRank back to 1 (A)');
});

test('HeartAttackModel 2-player valid slap transfers pile to slower player, resets call to 0, and gives loser next turn', () => {
  const model = new HeartAttackModel({ playerCount: 2, seed: 7 });
  model.hands = [
    [makeCard('spades', 9), makeCard('clubs', 2), makeCard('hearts', 10)],
    [makeCard('hearts', 2), makeCard('diamonds', 4), makeCard('spades', 8)],
  ];
  model.turn = 0;

  // Flip 1: side 0 calls 1 (A), flips 9♠ -> no match
  assert.equal(model.applyAction({ type: 'flip', side: 0 }).ok, true);
  assert.equal(model.slapActive, false);

  // Flip 2: side 1 calls 2, flips 2♥ -> MATCH!
  assert.equal(model.applyAction({ type: 'flip', side: 1 }).ok, true);
  assert.equal(model.slapActive, true);
  assert.equal(model.slapReason, 'rank');
  assert.equal(model.centerPile.length, 2);

  // Side 0 slaps first -> side 1 (slower) absorbs 2 cards
  const seqBefore = model.pileSeq;
  const slapRes = model.applyAction({ type: 'slap', side: 0, pileSeq: seqBefore });
  assert.equal(slapRes.ok, true);
  assert.equal(slapRes.resolved, true);
  assert.equal(slapRes.loser, 1);

  assert.equal(model.centerPile.length, 0);
  assert.equal(model.calledRank, 0);
  assert.equal(model.slapActive, false);
  assert.equal(model.hands[0].length, 2);
  assert.equal(model.hands[1].length, 4);
  assert.equal(model.turn, 1, 'loser of slap flips first next round');
  assert.equal(model.slapStats[0], 1);
  assert.equal(model.pileSeq, seqBefore + 1);

  // Late P2P slap with stale pileSeq is cleanly rejected without false-slap penalty
  const staleRes = model.applyAction({ type: 'slap', side: 1, pileSeq: seqBefore });
  assert.equal(staleRes.ok, false);
  assert.equal(model.falseSlaps[1], 0);
});

test('HeartAttackModel 3-player slap race records slapOrder, locks flip, rejects duplicate slaps, and penalizes slowest', () => {
  const model = new HeartAttackModel({ playerCount: 3, seed: 12 });
  model.hands = [
    [makeCard('hearts', 1), makeCard('clubs', 5)],
    [makeCard('spades', 6), makeCard('diamonds', 7)],
    [makeCard('clubs', 8), makeCard('hearts', 9)],
  ];
  model.turn = 0;

  // Side 0 calls 1 (A), flips A♥ -> MATCH!
  assert.equal(model.applyAction({ type: 'flip', side: 0 }).ok, true);
  assert.equal(model.slapActive, true);

  // First slap by side 2 -> race in progress
  const r1 = model.applyAction({ type: 'slap', side: 2, pileSeq: model.pileSeq });
  assert.equal(r1.ok, true);
  assert.equal(r1.resolved, false);
  assert.deepEqual(model.slapOrder, [2]);

  // Duplicate slap by side 2 rejected
  assert.equal(model.applyAction({ type: 'slap', side: 2 }).ok, false);
  assert.equal(model.canSideAct(2, { type: 'slap' }), false);

  // Flipping during active slap race is locked
  assert.equal(model.canSideAct(1, { type: 'flip' }), false);
  assert.equal(model.applyAction({ type: 'flip', side: 1 }).ok, false);

  // Second slap by side 0 -> side 1 is slowest and eats the pile!
  const r2 = model.applyAction({ type: 'slap', side: 0, pileSeq: model.pileSeq });
  assert.equal(r2.ok, true);
  assert.equal(r2.resolved, true);
  assert.equal(r2.loser, 1);
  assert.equal(model.hands[1].length, 3);
  assert.equal(model.turn, 1);
  assert.deepEqual(model.slapOrder, []);
  assert.equal(model.slapStats[2], 1);
  assert.equal(model.slapStats[0], 1);
});

test('HeartAttackModel false slap penalizes slapper with center pile and rejects slapping empty pile', () => {
  const model = new HeartAttackModel({ playerCount: 2, seed: 21 });
  model.hands = [
    [makeCard('clubs', 10), makeCard('spades', 4)],
    [makeCard('hearts', 8), makeCard('diamonds', 3)],
  ];
  model.turn = 0;

  // Empty pile slap rejected
  assert.equal(model.applyAction({ type: 'slap', side: 0 }).ok, false);

  // Flip 10♣ on call 1 -> no match
  assert.equal(model.applyAction({ type: 'flip', side: 0 }).ok, true);
  assert.equal(model.slapActive, false);

  // Side 1 slaps by mistake -> eats the pile!
  const res = model.applyAction({ type: 'slap', side: 1, pileSeq: model.pileSeq });
  assert.equal(res.ok, true);
  assert.equal(res.falseSlap, true);
  assert.equal(res.loser, 1);
  assert.equal(model.hands[1].length, 3);
  assert.equal(model.centerPile.length, 0);
  assert.equal(model.calledRank, 0);
  assert.equal(model.turn, 1);
  assert.equal(model.falseSlaps[1], 1);
});

test('HeartAttackModel allows missed slap to be covered by next flip when everyone still has cards', () => {
  const model = new HeartAttackModel({ playerCount: 2, seed: 33 });
  model.hands = [
    [makeCard('hearts', 1), makeCard('clubs', 7)],
    [makeCard('spades', 9), makeCard('diamonds', 4)],
  ];
  model.turn = 0;

  // Side 0 flips A♥ on call 1 -> match, but both players still have cards and nobody slapped
  assert.equal(model.applyAction({ type: 'flip', side: 0 }).ok, true);
  assert.equal(model.slapActive, true);
  assert.equal(model.canSideAct(1, { type: 'flip' }), true);

  // Side 1 misses it and flips 9♠ on call 2 -> match cleared!
  const f2 = model.applyAction({ type: 'flip', side: 1 });
  assert.equal(f2.ok, true);
  assert.equal(model.slapActive, false);
  assert.equal(model.centerPile.length, 2);
  assert.equal(model.calledRank, 2);
});

test('HeartAttackModel victory: non-match last card wins immediately; match last card triggers clutch slap showdown', () => {
  // Scenario A: Last card does NOT match -> instant win
  const mA = new HeartAttackModel({ playerCount: 2, seed: 1 });
  mA.hands = [
    [makeCard('spades', 9)],
    [makeCard('hearts', 4), makeCard('clubs', 5)],
  ];
  mA.turn = 0;
  assert.equal(mA.applyAction({ type: 'flip', side: 0 }).ok, true);
  assert.equal(mA.winner, 0);

  // Scenario B: Last card DOES match -> clutch slap showdown (flipper slaps first -> wins!)
  const mB = new HeartAttackModel({ playerCount: 2, seed: 2 });
  mB.hands = [
    [makeCard('hearts', 1)],
    [makeCard('clubs', 5), makeCard('spades', 8)],
  ];
  mB.turn = 0;
  assert.equal(mB.applyAction({ type: 'flip', side: 0 }).ok, true);
  assert.equal(mB.winner, null, 'must survive slap to win');
  assert.equal(mB.slapActive, true);
  assert.equal(mB.canSideAct(1, { type: 'flip' }), false, 'cannot skip clutch match-point slap');

  assert.equal(mB.applyAction({ type: 'slap', side: 0 }).ok, true);
  assert.equal(mB.winner, 0, 'survived clutch slap with 0 cards -> wins!');

  // Scenario C: Last card DOES match -> opponent slaps first -> flipper absorbs pile and game continues!
  const mC = new HeartAttackModel({ playerCount: 2, seed: 3 });
  mC.hands = [
    [makeCard('hearts', 1)],
    [makeCard('clubs', 5), makeCard('spades', 8)],
  ];
  mC.turn = 0;
  assert.equal(mC.applyAction({ type: 'flip', side: 0 }).ok, true);
  assert.equal(mC.applyAction({ type: 'slap', side: 1 }).ok, true);
  assert.equal(mC.winner, null, 'flipper was slowest and absorbed pile -> game continues');
  assert.equal(mC.hands[0].length, 1);
  assert.equal(mC.turn, 0);
});

test('HeartAttackModel getPublicStateFor masks all face-down hands during play and reveals after game over', () => {
  const model = new HeartAttackModel({ playerCount: 3, seed: 55 });
  const pub0 = model.getPublicStateFor(0);
  const pubLocal = model.getPublicStateFor(null);

  for (const state of [pub0, pubLocal]) {
    for (let s = 0; s < 3; s += 1) {
      assert.equal(state.hands[s].length, state.handCounts[s]);
      assert.ok(state.hands[s].every((c) => c.hidden === true), 'face-down stacks stay hidden even from owner');
    }
  }

  model.applyAction({ type: 'flip', side: 0 });
  const afterFlip = model.getPublicStateFor(1);
  assert.equal(afterFlip.centerPile.length, 1);
  assert.ok(!afterFlip.centerPile[0].hidden, 'center pile cards are face-up and public');

  // After winner is decided, remaining hands can be inspected
  model.resign(1);
  model.resign(2);
  assert.equal(model.winner, 0);
  const ended = model.getPublicStateFor(1);
  assert.ok(ended.hands[0].every((c) => !c.hidden));
});

test('HeartAttackModel resign handles 2-player win and 3-player mid-slap resolution', () => {
  const m2 = new HeartAttackModel({ playerCount: 2, seed: 10 });
  assert.equal(m2.resign(0).ok, true);
  assert.equal(m2.winner, 1);

  const m3 = new HeartAttackModel({ playerCount: 3, seed: 11 });
  m3.hands = [
    [makeCard('hearts', 1), makeCard('clubs', 5)],
    [makeCard('spades', 6), makeCard('diamonds', 7)],
    [makeCard('clubs', 8), makeCard('hearts', 9)],
  ];
  m3.applyAction({ type: 'flip', side: 0 }); // Match on A
  m3.applyAction({ type: 'slap', side: 0 }); // Side 0 slapped; 1 and 2 remaining
  assert.equal(m3.resign(2).ok, true); // Side 2 resigns -> only side 1 left unslapped -> resolves immediately!
  assert.equal(m3.winner, null);
  assert.equal(m3.centerPile.length, 0);
  assert.equal(m3.hands[1].length, 3);
  assert.equal(m3.turn, 1);
});

test('HeartAttackModel serialize and deserialize round-trip preserves full state', () => {
  const model = new HeartAttackModel({
    playerCount: 4,
    seed: 909,
    enableDoubleMatch: true,
    enableSandwich: true,
    showMatchHint: true,
  });
  model.applyAction({ type: 'flip', side: 0 });
  model.applyAction({ type: 'flip', side: 1 });

  const snap = model.serialize();
  const restored = new HeartAttackModel({ playerCount: 2, seed: 1 });
  restored.deserialize(snap);

  assert.deepEqual(restored.serialize(), snap);
  assert.equal(restored.playerCount, 4);
  assert.equal(restored.options.enableDoubleMatch, true);
  assert.equal(restored.options.enableSandwich, true);
  assert.equal(restored.options.showMatchHint, true);
});

test('HeartAttack index.js & HeartAttackView render local hotseat, P2P, and spectator cleanly', () => {
  const mount = makeStubMount();
  const { model, view } = createGame(mount, {});
  assert.equal(model.gameId, 'heart-attack');

  model.reset({ playerCount: 3, seed: 123, enableDoubleMatch: true });
  const players = [
    { side: 0, nickname: '小美', avatar: '🦊' },
    { side: 1, nickname: '阿明', avatar: '🐼' },
    { side: 2, nickname: '阿凱', avatar: '🦁' },
  ];

  // Local hotseat mode: renders per-player slap pads and real player names
  view.render(model.getPublicStateFor(null), {
    localSide: null,
    players,
    getPlayerName: (s) => players[s]?.nickname || `座位 ${s + 1}`,
    roomPhase: 'playing',
    dispatch: () => ({ ok: true }),
  });
  assert.ok(mount.tableStub.innerHTML.includes('小美'));
  assert.ok(mount.tableStub.innerHTML.includes('阿明'));
  assert.ok(mount.tableStub.innerHTML.includes('阿凱'));
  assert.ok(mount.tableStub.innerHTML.includes('data-action="flip"'));
  assert.ok(mount.tableStub.innerHTML.includes('data-action="slap"'));
  assert.ok(!mount.tableStub.innerHTML.includes('玩家 1'), 'should replace generic names with real names');

  // P2P mode: renders mega slap button for localSide
  view.render(model.getPublicStateFor(1), {
    localSide: 1,
    players,
    getPlayerName: (s) => players[s]?.nickname || `座位 ${s + 1}`,
    roomPhase: 'playing',
    dispatch: () => ({ ok: true }),
  });
  assert.ok(mount.tableStub.innerHTML.includes('ha-mega-slap-btn'));

  // Spectator mode
  view.render(model.getPublicStateFor(-1), {
    localSide: -1,
    players,
    getPlayerName: (s) => players[s]?.nickname || `座位 ${s + 1}`,
    roomPhase: 'playing',
    dispatch: () => ({ ok: true }),
  });
  assert.ok(mount.tableStub.innerHTML.includes('觀戰模式'));

  view.destroy();
});
