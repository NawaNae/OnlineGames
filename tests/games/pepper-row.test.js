import test from 'node:test';
import assert from 'node:assert/strict';
import { PepperRowModel, INITIAL_PEPPERS, MAX_HP, getCardSpice } from '../../src/games/pepper-row/PepperRowModel.js';
import { renderPlayerHudStrip } from '../../src/ui/PlayerHud.js';

test('PepperRow computes exact spice values for 1..104 cards', () => {
  assert.equal(getCardSpice(55), 7);
  assert.equal(getCardSpice(11), 5);
  assert.equal(getCardSpice(99), 5);
  assert.equal(getCardSpice(10), 3);
  assert.equal(getCardSpice(100), 3);
  assert.equal(getCardSpice(5), 2);
  assert.equal(getCardSpice(65), 2);
  assert.equal(getCardSpice(1), 1);
  assert.equal(getCardSpice(104), 1);
});

test('PepperRow starts every player at 100 peppers, deals 10 cards + 4 rows, and hides picks', () => {
  const game = new PepperRowModel({ seed: 42, playerCount: 3 });
  const st = game.getState();
  assert.equal(st.playerCount, 3);
  assert.deepEqual(st.scores, [INITIAL_PEPPERS, INITIAL_PEPPERS, INITIAL_PEPPERS]);
  assert.equal(st.rows.length, 4);
  for (const h of st.hands) assert.equal(h.length, 10);

  const c0 = st.hands[0][0];
  assert.equal(game.applyAction({ type: 'pickCard', side: 0, card: c0 }).ok, true);
  assert.equal(game.canSideAct(0), false);
  assert.equal(game.canSideAct(1), true);

  const pub1 = game.getPublicStateFor(1);
  assert.equal(pub1.hands[0][0].hidden, true);
  assert.equal(pub1.pickedReady[0], true);
  assert.equal(pub1.pendingPicks[0]?.hidden, true);
});

test('PepperRow deducts peppers from 100 on 6th-card bust and row-take, crowning highest remaining peppers', () => {
  const game = new PepperRowModel({ seed: 1, playerCount: 2, mode: 'single' });
  const s = game.serialize();
  s.rows = [
    [10, 12, 14, 16, 18], // 5 cards! 6th card deducts 3+1+1+1+1 = 7 peppers
    [30],                 // 3 peppers
    [50],
    [70],
  ];
  s.hands = [
    [20, 40],
    [5, 60],
  ];
  s.pendingPicks = [null, null];
  s.scores = [100, 100];
  s.round = 9;
  s.phase = 'pick';
  game.deserialize(s);

  assert.equal(game.applyAction({ type: 'pickCard', side: 0, card: 20 }).ok, true);
  assert.equal(game.applyAction({ type: 'pickCard', side: 1, card: 5 }).ok, true);

  const mid = game.getState();
  assert.equal(mid.phase, 'choose_row');
  assert.equal(mid.turn, 1);

  assert.equal(game.applyAction({ type: 'chooseRow', rowIndex: 1 }).ok, true);
  const after = game.getState();
  assert.equal(after.scores[1], 97);
  assert.equal(after.scores[0], 93);
  assert.deepEqual(after.rows[1], [5]);
  assert.deepEqual(after.rows[0], [20]);
  assert.equal(after.resolutionSteps.length, 2);
  assert.equal(after.resolutionSteps[0].stepType, 'take_row');
  assert.equal(after.resolutionSteps[1].stepType, 'bust');

  // Final round: both place safely -> Player 1 (97🌶) beats Player 0 (93🌶)!
  assert.equal(game.applyAction({ type: 'pickCard', side: 0, card: 40 }).ok, true);
  assert.equal(game.applyAction({ type: 'pickCard', side: 1, card: 60 }).ok, true);
  assert.equal(game.getState().winner, 1);
});

test('PepperRow classic100 ends hand when any player drops to 0 or below and crowns highest remaining', () => {
  const game = new PepperRowModel({ seed: 2, playerCount: 2, mode: 'classic100' });
  const s = game.serialize();
  s.rows = [
    [10, 12, 14, 16, 18], // 7 spice
    [30],
    [50],
    [70],
  ];
  s.hands = [[20], [35]];
  s.pendingPicks = [null, null];
  s.scores = [5, 42]; // Player 0 drops to -2 -> triggers game end!
  s.round = 10;
  s.phase = 'pick';
  game.deserialize(s);

  assert.equal(game.applyAction({ type: 'pickCard', side: 0, card: 20 }).ok, true);
  assert.equal(game.applyAction({ type: 'pickCard', side: 1, card: 35 }).ok, true);
  const finalState = game.getState();
  assert.equal(finalState.scores[0], -2);
  assert.equal(finalState.scores[1], 42);
  assert.equal(finalState.winner, 1);
  assert.match(finalState.lastEvent, /42 HP/);
});

test('PepperRow HP bar renders clamped percentage and color tones via PlayerHud', () => {
  assert.equal(MAX_HP, 100);
  const html = renderPlayerHudStrip([
    { name: '滿血', hpBar: { value: 85, max: MAX_HP, label: 'HP 85 / 100' }, scoreText: '❤️ 85' },
    { name: '半血', hpBar: { value: 40, max: MAX_HP, label: 'HP 40 / 100' }, scoreText: '❤️ 40' },
    { name: '爆辣', hpBar: { value: -5, max: MAX_HP, label: 'HP -5 / 100' }, scoreText: '❤️ -5' },
  ]);
  assert.match(html, /role="progressbar"/);
  assert.match(html, /hud-hp-fill tone-ok" style="width:85\.0%"/);
  assert.match(html, /hud-hp-fill tone-warm" style="width:40\.0%"/);
  assert.match(html, /hud-hp-fill tone-danger" style="width:0\.0%"/);
});
