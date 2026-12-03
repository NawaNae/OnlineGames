import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RL_VALID_PLAYER_COUNTS,
  RL_INITIAL_CHIPS,
  RL_WHEEL_ORDER,
  RL_RED_NUMBERS,
  RL_TRACK_RADIUS,
  RL_POCKET_RADIUS,
  getPocketColor,
  describePocket,
  evaluateRouletteBet,
  createRouletteSpinPlan,
  sampleRouletteSpinPlan,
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

function angularDiffMod360(a, b) {
  const diff = (((a - b) % 360) + 540) % 360 - 180;
  return Math.abs(diff);
}

test('createRouletteSpinPlan varies duration and motion deterministically per spin', () => {
  const plans = [];
  for (let seq = 1; seq <= 24; seq += 1) {
    plans.push(createRouletteSpinPlan({
      wheelIndex: (seq * 7) % RL_WHEEL_ORDER.length,
      seed: 90210,
      spinSeq: seq,
      startWheelDeg: seq * 37,
      startBallDeg: seq * 53,
      reduced: false,
    }));
  }

  // Deterministic for identical inputs
  const replay = createRouletteSpinPlan({
    wheelIndex: 7,
    seed: 90210,
    spinSeq: 1,
    startWheelDeg: 37,
    startBallDeg: 53,
    reduced: false,
  });
  assert.deepEqual(replay, plans[0]);

  const durations = plans.map((p) => p.durationMs);
  const minDur = Math.min(...durations);
  const maxDur = Math.max(...durations);
  assert.ok(minDur >= 4800 && maxDur <= 8200, `full durations should stay in 4800..8200ms, got ${minDur}..${maxDur}`);
  assert.ok(maxDur - minDur >= 1400, `durations should vary meaningfully, got spread ${maxDur - minDur}ms`);

  // Motion variety: directions, rest angles, drop timings, bounce counts, ball laps
  const dirs = new Set(plans.map((p) => p.wheelDir));
  assert.equal(dirs.size, 2, 'wheel spin direction should vary between clockwise and counter-clockwise');
  const bounceCounts = new Set(plans.map((p) => p.bounceCount));
  assert.ok(bounceCounts.size >= 2, 'pocket bounce count should vary across spins');
  const restAngles = plans.map((p) => p.finalRestAngle);
  assert.ok(Math.max(...restAngles) - Math.min(...restAngles) > 180, 'final resting angle should vary around the wheel');
  for (const p of plans) {
    assert.equal(p.ballDir, -p.wheelDir, 'ball must always counter-rotate relative to wheel');
    assert.ok(p.ballLaps >= 6, `full spin should orbit at least 6 laps, got ${p.ballLaps}`);
  }

  // Reduced motion stays brisk while still varying slightly
  const reducedPlans = Array.from({ length: 12 }, (_, i) => createRouletteSpinPlan({
    wheelIndex: i % 37,
    seed: 42,
    spinSeq: i + 1,
    reduced: true,
  }));
  for (const rp of reducedPlans) {
    assert.ok(rp.durationMs >= 900 && rp.durationMs <= 1300, `reduced duration ${rp.durationMs} out of bounds`);
  }
});

test('sampleRouletteSpinPlan orbits smoothly, bounces into exact winning pocket, and co-rotates to rest', () => {
  const sliceDeg = 360 / RL_WHEEL_ORDER.length;

  for (let wheelIndex = 0; wheelIndex < RL_WHEEL_ORDER.length; wheelIndex += 1) {
    const plan = createRouletteSpinPlan({
      wheelIndex,
      seed: 7777 + wheelIndex * 13,
      spinSeq: wheelIndex + 1,
      startWheelDeg: (wheelIndex * 41) % 360,
      startBallDeg: (wheelIndex * 89) % 360,
      reduced: false,
    });

    const start = sampleRouletteSpinPlan(plan, 0);
    const mid = sampleRouletteSpinPlan(plan, 0.5);
    const atDrop = sampleRouletteSpinPlan(plan, plan.uDrop);
    const atCapture = sampleRouletteSpinPlan(plan, plan.uCapture);
    const end = sampleRouletteSpinPlan(plan, 1);

    // Starts on outer track
    assert.equal(start.ballRadius, RL_TRACK_RADIUS);
    // Ball does NOT burn >85% of its travel in the first half (sustained multi-second orbit!)
    const totalBallBeforeCapture = Math.abs(plan.captureBallAngle - plan.startBall);
    const travelAtHalfCapture = Math.abs(sampleRouletteSpinPlan(plan, plan.uCapture * 0.5).ballDeg - start.ballDeg);
    const ratioAtHalf = travelAtHalfCapture / totalBallBeforeCapture;
    assert.ok(
      ratioAtHalf >= 0.55 && ratioAtHalf <= 0.82,
      `ball should decelerate gradually (ratio at half capture = ${ratioAtHalf.toFixed(3)})`,
    );

    // Still orbiting on outer track right up to uDrop
    assert.ok(Math.abs(atDrop.ballRadius - RL_TRACK_RADIUS) < 0.01);

    // At uCapture, ball meets exact winning pocket angle and pocket radius
    const pocketAtCapture = atCapture.wheelDeg + wheelIndex * sliceDeg;
    assert.ok(angularDiffMod360(atCapture.ballDeg, pocketAtCapture) < 0.05);
    assert.ok(Math.abs(atCapture.ballRadius - RL_POCKET_RADIUS) < 0.05);

    // After uCapture, wheel keeps turning and carries the ball inside the pocket!
    assert.ok(Math.abs(end.wheelDeg - atCapture.wheelDeg) > 10, 'wheel should still coast after capture');
    const postMid = sampleRouletteSpinPlan(plan, (plan.uCapture + 1) / 2);
    const pocketAtPostMid = postMid.wheelDeg + wheelIndex * sliceDeg;
    assert.ok(
      angularDiffMod360(postMid.ballDeg, pocketAtPostMid) < sliceDeg * 0.5,
      'captured ball must stay inside winning pocket while co-rotating',
    );

    // At u = 1, ball sits centered in winning pocket at finalRestAngle and RL_POCKET_RADIUS
    const pocketAtEnd = end.wheelDeg + wheelIndex * sliceDeg;
    assert.ok(angularDiffMod360(end.ballDeg, pocketAtEnd) < 0.001);
    assert.ok(angularDiffMod360(end.ballDeg, plan.finalRestAngle) < 0.001);
    assert.equal(end.ballRadius, RL_POCKET_RADIUS);
    assert.ok(mid.wheelDeg !== start.wheelDeg);

    // Check continuity across phase boundaries (uDrop and uCapture)
    const eps = 1e-4;
    for (const boundary of [plan.uDrop, plan.uCapture]) {
      const before = sampleRouletteSpinPlan(plan, boundary - eps);
      const after = sampleRouletteSpinPlan(plan, boundary + eps);
      assert.ok(Math.abs(after.ballRadius - before.ballRadius) < 1.5, `radius jump at ${boundary}`);
      assert.ok(angularDiffMod360(after.ballDeg, before.ballDeg) < 3.0, `angle jump at ${boundary}`);
    }
  }
});

test('Roulette endless bankruptcy mode (totalRounds=0): 1-player plays endlessly past round 10 until broke and tracks peakChips', () => {
  const m = new RouletteModel({ playerCount: 1, totalRounds: 0, seed: 808 });
  assert.equal(m.getState().options.totalRounds, 0);
  assert.deepEqual(m.getState().peakChips, [1000]);
  assert.equal(m.getState().lastEvent.includes('/0'), false);

  // Jump past round 10 and place small bet -> should NOT end when solvent
  const snap = m.serialize();
  snap.round = 12;
  m.deserialize(snap);
  assert.equal(m.getState().options.totalRounds, 0);

  assert.equal(m.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 100 }).ok, true);
  assert.equal(m.applyAction({ type: 'lockBet', side: 0 }).ok, true);
  let st = m.getState();
  assert.equal(st.winner, null);
  assert.equal(st.phase, 'round_end');
  assert.equal(st.lastEvent.includes('/0'), false);
  assert.ok(st.peakChips[0] >= 1000);

  // Next round: find losing straight number for next spin and go all-in to verify bankruptcy ends match
  assert.equal(m.applyAction({ type: 'nextRound' }).ok, true);
  const probe = new RouletteModel();
  probe.deserialize(m.serialize());
  probe.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 10 });
  probe.applyAction({ type: 'lockBet', side: 0 });
  const nextNumber = probe.getState().lastSpin.number;
  const wrongNumber = nextNumber === 0 ? 1 : 0;

  const avail = m.getState().chips[0];
  assert.equal(m.applyAction({ type: 'placeBet', side: 0, betType: 'straight', number: wrongNumber, amount: avail }).ok, true);
  assert.equal(m.applyAction({ type: 'lockBet', side: 0 }).ok, true);
  st = m.getState();
  assert.equal(st.chips[0], 0);
  assert.equal(st.winner, 'draw');
  assert.match(st.lastEvent, /破產|歸零/);
});

test('Roulette endless bankruptcy mode (totalRounds=0): multiplayer crowns last survivor immediately and supports draw on simultaneous wipeout', () => {
  const m = new RouletteModel({ playerCount: 2, totalRounds: 0, seed: 909 });

  // Probe next landed number deterministically
  const probe = new RouletteModel();
  probe.deserialize(m.serialize());
  probe.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 10 });
  probe.applyAction({ type: 'lockBet', side: 0 });
  probe.applyAction({ type: 'placeBet', side: 1, betType: 'red', amount: 10 });
  probe.applyAction({ type: 'lockBet', side: 1 });
  const landed = probe.getState().lastSpin.number;
  const wrongNum = landed === 0 ? 1 : 0;

  // P0 goes all-in on wrongNum (goes broke), P1 bets $100 safely on landed -> P1 immediately wins!
  assert.equal(m.applyAction({ type: 'placeBet', side: 0, betType: 'straight', number: wrongNum, amount: 1000 }).ok, true);
  assert.equal(m.applyAction({ type: 'lockBet', side: 0 }).ok, true);
  assert.equal(m.applyAction({ type: 'placeBet', side: 1, betType: 'straight', number: landed, amount: 100 }).ok, true);
  assert.equal(m.applyAction({ type: 'lockBet', side: 1 }).ok, true);
  const st = m.getState();
  assert.equal(st.chips[0], 0);
  assert.ok(st.chips[1] > 1000);
  assert.equal(st.winner, 1);

  // Both all-in on wrongNum -> simultaneous wipeout -> draw
  const mDraw = new RouletteModel({ playerCount: 2, totalRounds: 0, seed: 909 });
  assert.equal(mDraw.applyAction({ type: 'placeBet', side: 0, betType: 'straight', number: wrongNum, amount: 1000 }).ok, true);
  assert.equal(mDraw.applyAction({ type: 'lockBet', side: 0 }).ok, true);
  assert.equal(mDraw.applyAction({ type: 'placeBet', side: 1, betType: 'straight', number: wrongNum, amount: 1000 }).ok, true);
  assert.equal(mDraw.applyAction({ type: 'lockBet', side: 1 }).ok, true);
  assert.equal(mDraw.getState().winner, 'draw');
});

test('RouletteView renders endless bankruptcy mode without /0 artifacts', () => {
  const tableEl = {
    innerHTML: '',
    addEventListener: () => {},
    querySelector: () => null,
    classList: { toggle: () => {} },
  };
  const mount = {
    innerHTML: '',
    querySelector: () => tableEl,
  };
  const { model, view } = createGame(mount, {});
  model.reset({ playerCount: 1, totalRounds: 0, seed: 910 });
  view.render(model.getPublicStateFor(null), {
    localSide: 0,
    players: [{ side: 0, nickname: '獨行俠', avatar: '🦊', isSelf: true }],
    getPlayerName: () => '獨行俠',
    dispatch: () => ({ ok: true }),
    motionMode: 'reduced',
    roomPhase: 'playing',
  });
  assert.equal(tableEl.innerHTML.includes('/0'), false);
  assert.match(tableEl.innerHTML, /無限破產戰/);
  view.destroy();
});
