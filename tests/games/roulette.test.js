import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RL_VALID_PLAYER_COUNTS,
  RL_INITIAL_CHIPS,
  RL_WHEEL_ORDER,
  RL_RED_NUMBERS,
  getPocketColor,
  describePocket,
  evaluateRouletteBet,
  RouletteModel,
} from '../../src/games/roulette/RouletteModel.js';
import { createGame } from '../../src/games/roulette/index.js';

test('European single-zero roulette wheel has 37 unique pockets: 1 green (0), 18 red, 18 black', () => {
  assert.equal(RL_WHEEL_ORDER.length, 37);
  const uniq = new Set(RL_WHEEL_ORDER);
  assert.equal(uniq.size, 37);
  for (let n = 0; n <= 36; n += 1) {
    assert.equal(uniq.has(n), true, `missing pocket ${n}`);
  }

  const greens = RL_WHEEL_ORDER.filter((n) => getPocketColor(n) === 'green');
  const reds = RL_WHEEL_ORDER.filter((n) => getPocketColor(n) === 'red');
  const blacks = RL_WHEEL_ORDER.filter((n) => getPocketColor(n) === 'black');

  assert.deepEqual(greens, [0]);
  assert.equal(reds.length, 18);
  assert.equal(blacks.length, 18);
  assert.equal(RL_RED_NUMBERS.length, 18);

  // Adjacent pockets after 0 strictly alternate red/black around the wheel
  for (let i = 1; i < RL_WHEEL_ORDER.length - 1; i += 1) {
    assert.notEqual(
      getPocketColor(RL_WHEEL_ORDER[i]),
      getPocketColor(RL_WHEEL_ORDER[i + 1]),
      `adjacent pockets ${RL_WHEEL_ORDER[i]} and ${RL_WHEEL_ORDER[i + 1]} should alternate colors`,
    );
  }
});

test('describePocket reports exact color, parity, half, and dozen attributes', () => {
  const zero = describePocket(0);
  assert.equal(zero.color, 'green');
  assert.equal(zero.parity, null);
  assert.equal(zero.half, null);
  assert.equal(zero.dozen, null);

  const p19 = describePocket(19);
  assert.equal(p19.color, 'red');
  assert.equal(p19.parity, 'odd');
  assert.equal(p19.half, 'high');
  assert.equal(p19.dozen, 2);

  const p36 = describePocket(36);
  assert.equal(p36.color, 'red');
  assert.equal(p36.parity, 'even');
  assert.equal(p36.half, 'high');
  assert.equal(p36.dozen, 3);

  const p2 = describePocket(2);
  assert.equal(p2.color, 'black');
  assert.equal(p2.parity, 'even');
  assert.equal(p2.half, 'low');
  assert.equal(p2.dozen, 1);
});

test('evaluateRouletteBet computes exact payouts and clear reasons for Red, Black, Green(0), outside, and straight bets', () => {
  // Green 0 hits: green pays 35:1, straight(0) pays 35:1, red/black/odd/even/low/high/dozens all lose!
  const greenHit = evaluateRouletteBet({ type: 'green', amount: 100 }, 0);
  assert.equal(greenHit.won, true);
  assert.equal(greenHit.odds, 35);
  assert.equal(greenHit.payout, 3600);
  assert.equal(greenHit.netProfit, 3500);
  assert.ok(greenHit.reason.includes('0'));

  const redOnZero = evaluateRouletteBet({ type: 'red', amount: 100 }, 0);
  assert.equal(redOnZero.won, false);
  assert.equal(redOnZero.payout, 0);
  assert.equal(redOnZero.netProfit, -100);
  assert.ok(redOnZero.reason.includes('0'));

  const evenOnZero = evaluateRouletteBet({ type: 'even', amount: 50 }, 0);
  assert.equal(evenOnZero.won, false);

  // Red 19 hits
  const redHit = evaluateRouletteBet({ type: 'red', amount: 100 }, 19);
  assert.equal(redHit.won, true);
  assert.equal(redHit.odds, 1);
  assert.equal(redHit.payout, 200);
  assert.equal(redHit.netProfit, 100);

  const blackMiss = evaluateRouletteBet({ type: 'black', amount: 100 }, 19);
  assert.equal(blackMiss.won, false);
  assert.equal(blackMiss.payout, 0);

  // Dozen pays 2:1
  const doz2Hit = evaluateRouletteBet({ type: 'dozen2', amount: 50 }, 19);
  assert.equal(doz2Hit.won, true);
  assert.equal(doz2Hit.odds, 2);
  assert.equal(doz2Hit.payout, 150);
  assert.equal(doz2Hit.netProfit, 100);

  // Straight number pays 35:1
  const straightHit = evaluateRouletteBet({ type: 'straight', number: 19, amount: 20 }, 19);
  assert.equal(straightHit.won, true);
  assert.equal(straightHit.odds, 35);
  assert.equal(straightHit.payout, 720);
  assert.equal(straightHit.netProfit, 700);
});

test('RouletteModel supports 1-4 players, deterministic spins, multi-betting, clearBets, and rebet', () => {
  assert.deepEqual([...RL_VALID_PLAYER_COUNTS], [1, 2, 3, 4]);

  const m1 = new RouletteModel({ playerCount: 1, totalRounds: 5, seed: 12345 });
  const m2 = new RouletteModel({ playerCount: 1, totalRounds: 5, seed: 12345 });

  assert.equal(m1.getState().chips[0], RL_INITIAL_CHIPS);
  // Cannot lock empty bet
  assert.equal(m1.applyAction({ type: 'lockBet', side: 0 }).ok, false);

  // Place multiple bets (merging duplicate target)
  assert.equal(m1.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 100 }).ok, true);
  assert.equal(m1.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 50 }).ok, true);
  assert.equal(m1.applyAction({ type: 'placeBet', side: 0, betType: 'green', amount: 20 }).ok, true);
  assert.equal(m1.getState().chips[0], 1000 - 170);
  assert.equal(m1.getState().bets[0].length, 2);
  assert.equal(m1.getState().bets[0][0].amount, 150);

  // Clear bets refunds exact chips
  assert.equal(m1.applyAction({ type: 'clearBets', side: 0 }).ok, true);
  assert.equal(m1.getState().chips[0], 1000);
  assert.equal(m1.getState().bets[0].length, 0);

  // Place same bets on m1 and m2 -> deterministic identical spin result!
  assert.equal(m1.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 100 }).ok, true);
  assert.equal(m1.applyAction({ type: 'lockBet', side: 0 }).ok, true);

  assert.equal(m2.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 100 }).ok, true);
  assert.equal(m2.applyAction({ type: 'lockBet', side: 0 }).ok, true);

  assert.deepEqual(m1.getState().lastSpin, m2.getState().lastSpin);
  assert.equal(m1.getState().phase, 'round_end');
  assert.equal(m1.getState().spinSeq, 1);
  assert.equal(m1.getState().history.length, 1);

  // Next round + rebet restores previous bet
  assert.equal(m1.applyAction({ type: 'nextRound' }).ok, true);
  assert.equal(m1.getState().round, 2);
  assert.equal(m1.getState().phase, 'bet');
  assert.equal(m1.applyAction({ type: 'rebet', side: 0 }).ok, true);
  assert.equal(m1.getState().bets[0].length, 1);
  assert.equal(m1.getState().bets[0][0].type, 'red');
  assert.equal(m1.getState().bets[0][0].amount, 100);
});

test('RouletteModel settles multi-player rounds simultaneously and crowns highest chips after totalRounds', () => {
  const m = new RouletteModel({ playerCount: 2, totalRounds: 2, seed: 555 });

  // Simultaneous betting: side 1 can bet before side 0
  assert.equal(m.canSideAct(1), true);
  assert.equal(m.applyAction({ type: 'placeBet', side: 1, betType: 'black', amount: 200 }).ok, true);
  assert.equal(m.applyAction({ type: 'lockBet', side: 1 }).ok, true);
  assert.equal(m.getState().phase, 'bet');

  assert.equal(m.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 200 }).ok, true);
  assert.equal(m.applyAction({ type: 'lockBet', side: 0 }).ok, true);
  assert.equal(m.getState().phase, 'round_end');
  assert.equal(m.getState().winner, null);

  // Round 2 -> finalizes match!
  assert.equal(m.applyAction({ type: 'nextRound' }).ok, true);
  assert.equal(m.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 100 }).ok, true);
  assert.equal(m.applyAction({ type: 'lockBet', side: 0 }).ok, true);
  assert.equal(m.applyAction({ type: 'placeBet', side: 1, betType: 'black', amount: 100 }).ok, true);
  assert.equal(m.applyAction({ type: 'lockBet', side: 1 }).ok, true);

  const st = m.getState();
  assert.notEqual(st.winner, null);
  assert.equal(st.history.length, 2);
});

test('RouletteModel serialize/deserialize roundtrip and resign', () => {
  const m = new RouletteModel({ playerCount: 2, totalRounds: 5, seed: 303 });
  assert.equal(m.applyAction({ type: 'placeBet', side: 0, betType: 'green', amount: 50 }).ok, true);
  const snap = m.serialize();
  const clone = new RouletteModel();
  clone.deserialize(snap);
  assert.deepEqual(clone.getState(), m.getState());

  assert.equal(clone.resign(0).ok, true);
  assert.equal(clone.getState().winner, 1);
});

test('Roulette createGame factory instantiates model and renders view cleanly', () => {
  const mount = {
    innerHTML: '',
    querySelector: () => ({
      innerHTML: '',
      addEventListener: () => {},
      querySelector: () => null,
    }),
  };
  const { model, view } = createGame(mount, {});
  assert.equal(model.gameId, 'roulette');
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
