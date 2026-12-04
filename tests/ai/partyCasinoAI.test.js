import test from 'node:test';
import assert from 'node:assert/strict';

import { createPRNG } from '../../src/core/prng.js';
import { nowMs } from '../../src/core/ai/aiCore.js';
import { chooseAction } from '../../src/core/ai/partyCasinoAI.js';

import { LastCardModel } from '../../src/games/last-card/LastCardModel.js';
import { PepperRowModel } from '../../src/games/pepper-row/PepperRowModel.js';
import { YachtDiceModel } from '../../src/games/yacht-dice/YachtDiceModel.js';
import { LiarsDiceModel, isValidHigherBid } from '../../src/games/liars-dice/LiarsDiceModel.js';
import { RouletteModel } from '../../src/games/roulette/RouletteModel.js';
import { BlackjackModel, evaluateBlackjackHand } from '../../src/games/blackjack/BlackjackModel.js';

/**
 * Simulates a complete bot-vs-bot match strictly using `model.getPublicStateFor(side)`
 * so fog-of-war is enforced on every move.
 */
function runBotMatch({
  gameId,
  model,
  difficulties,
  seed = 101,
  maxSteps = 4000,
}) {
  const rng = createPRNG(seed);
  let steps = 0;
  let maxMoveMs = 0;

  while (model.winner === null && steps < maxSteps) {
    let acted = false;

    for (let offset = 0; offset < model.playerCount; offset += 1) {
      const side = (model.turn + offset) % model.playerCount;
      const pubState = model.getPublicStateFor(side);
      const diff = difficulties[side % difficulties.length];

      const t0 = nowMs();
      const action = chooseAction({
        gameId,
        model,
        state: pubState,
        side,
        difficulty: diff,
        rng,
        hasActiveHuman: false,
      });
      const elapsed = nowMs() - t0;
      if (elapsed > maxMoveMs) maxMoveMs = elapsed;

      if (action) {
        const res = model.applyAction(action);
        assert.equal(
          res.ok,
          true,
          `[${gameId}] Illegal action at step ${steps} for side ${side}: ${JSON.stringify(action)} -> ${res.error}`,
        );
        steps += 1;
        acted = true;
        break;
      }
    }

    assert.equal(
      acted,
      true,
      `[${gameId}] Stalled with no bot action at step ${steps}, phase=${model.phase}, turn=${model.turn}`,
    );
  }

  assert.notEqual(model.winner, null, `[${gameId}] Match did not finish within ${maxSteps} steps`);
  assert.ok(maxMoveMs <= 140, `[${gameId}] Max move latency ${maxMoveMs.toFixed(2)}ms exceeded 140ms`);
  return { steps, maxMoveMs, winner: model.winner };
}

// ============================================================================
// Full Bot-vs-Bot Matches to Completion (All 6 Games)
// ============================================================================

test('Last Card: 2P and 4P bot-vs-bot matches finish cleanly', () => {
  const m2 = new LastCardModel({ playerCount: 2, seed: 2025 });
  const r2 = runBotMatch({ gameId: 'last-card', model: m2, difficulties: ['hard', 'medium'], seed: 11 });
  assert.ok(r2.steps > 0);

  const m4 = new LastCardModel({ playerCount: 4, seed: 4040, allowJumpIn: true });
  const r4 = runBotMatch({
    gameId: 'last-card',
    model: m4,
    difficulties: ['hard', 'medium', 'easy', 'hard'],
    seed: 22,
  });
  assert.ok(r4.steps > 0);
});

test('Pepper Row: 2P and 4P bot-vs-bot matches finish cleanly', () => {
  const m2 = new PepperRowModel({ playerCount: 2, mode: 'classic100', seed: 3030 });
  const r2 = runBotMatch({ gameId: 'pepper-row', model: m2, difficulties: ['hard', 'easy'], seed: 33 });
  assert.ok(r2.steps > 0);

  const m4 = new PepperRowModel({ playerCount: 4, mode: 'single', seed: 4141 });
  const r4 = runBotMatch({
    gameId: 'pepper-row',
    model: m4,
    difficulties: ['hard', 'medium', 'easy', 'hard'],
    seed: 44,
  });
  assert.ok(r4.steps > 0);
});

test('Yacht Dice: 2P bot-vs-bot match finishes cleanly with no toggleHold loops', () => {
  const m2 = new YachtDiceModel({ playerCount: 2, seed: 5050 });
  const r2 = runBotMatch({ gameId: 'yacht-dice', model: m2, difficulties: ['hard', 'medium'], seed: 55 });
  assert.ok(r2.steps >= 24 && r2.steps <= 600);
});

test('Liar\'s Dice: 2P and 3P bot-vs-bot matches finish cleanly', () => {
  const m2 = new LiarsDiceModel({ playerCount: 2, startingDice: 5, seed: 6060 });
  const r2 = runBotMatch({ gameId: 'liars-dice', model: m2, difficulties: ['hard', 'medium'], seed: 66 });
  assert.ok(r2.steps > 0);

  const m3 = new LiarsDiceModel({ playerCount: 3, startingDice: 3, seed: 7070 });
  const r3 = runBotMatch({
    gameId: 'liars-dice',
    model: m3,
    difficulties: ['hard', 'medium', 'easy'],
    seed: 77,
  });
  assert.ok(r3.steps > 0);
});

test('Roulette: 2P 5-round bot-vs-bot match finishes cleanly', () => {
  const m2 = new RouletteModel({ playerCount: 2, totalRounds: 5, seed: 8080 });
  const r2 = runBotMatch({ gameId: 'roulette', model: m2, difficulties: ['hard', 'easy'], seed: 88 });
  assert.ok(r2.steps > 0);
});

test('Blackjack: 2P 5-round bot-vs-bot match finishes cleanly', () => {
  const m2 = new BlackjackModel({ playerCount: 2, totalRounds: 5, seed: 9090 });
  const r2 = runBotMatch({ gameId: 'blackjack', model: m2, difficulties: ['hard', 'medium'], seed: 99 });
  assert.ok(r2.steps > 0);
});

// ============================================================================
// Human-Presence Protection on reveal / round_end
// ============================================================================

test('hasActiveHuman: true returns null on reveal/round_end in Liar\'s Dice, Roulette, Blackjack', () => {
  // 1. Liar's Dice reveal phase
  const ld = new LiarsDiceModel({ playerCount: 2, startingDice: 5, seed: 123 });
  ld.applyAction({ type: 'bid', side: 0, quantity: 3, face: 4 });
  ld.applyAction({ type: 'challenge', side: 1 });
  assert.equal(ld.phase, 'reveal');
  assert.equal(
    chooseAction({
      gameId: 'liars-dice',
      state: ld.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      hasActiveHuman: true,
    }),
    null,
  );
  assert.deepEqual(
    chooseAction({
      gameId: 'liars-dice',
      state: ld.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      hasActiveHuman: false,
    }),
    { type: 'nextRound' },
  );

  // 2. Roulette round_end phase
  const rl = new RouletteModel({ playerCount: 2, totalRounds: 5, seed: 456 });
  rl.applyAction({ type: 'placeBet', side: 0, betType: 'red', amount: 50 });
  rl.applyAction({ type: 'lockBet', side: 0 });
  rl.applyAction({ type: 'placeBet', side: 1, betType: 'black', amount: 50 });
  rl.applyAction({ type: 'lockBet', side: 1 });
  assert.equal(rl.phase, 'round_end');
  assert.equal(
    chooseAction({
      gameId: 'roulette',
      state: rl.getPublicStateFor(1),
      side: 1,
      difficulty: 'hard',
      hasActiveHuman: true,
    }),
    null,
  );
  assert.deepEqual(
    chooseAction({
      gameId: 'roulette',
      state: rl.getPublicStateFor(1),
      side: 1,
      difficulty: 'hard',
      hasActiveHuman: false,
    }),
    { type: 'nextRound' },
  );

  // 3. Blackjack round_end phase
  const bj = new BlackjackModel({ playerCount: 2, totalRounds: 5, seed: 789 });
  bj.applyAction({ type: 'bet', side: 0, amount: 50 });
  bj.applyAction({ type: 'bet', side: 1, amount: 50 });
  while (bj.phase === 'play' && bj.winner === null) {
    bj.applyAction({ type: 'stand', side: bj.turn });
  }
  assert.equal(bj.phase, 'round_end');
  assert.equal(
    chooseAction({
      gameId: 'blackjack',
      state: bj.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      hasActiveHuman: true,
    }),
    null,
  );
  assert.deepEqual(
    chooseAction({
      gameId: 'blackjack',
      state: bj.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      hasActiveHuman: false,
    }),
    { type: 'nextRound' },
  );
});

// ============================================================================
// Specific Tactical Tests
// ============================================================================

test('Yacht Dice: scores Yacht immediately on 5-of-a-kind and never loops toggleHold', () => {
  const model = new YachtDiceModel({ playerCount: 2, seed: 42 });
  model.applyAction({ type: 'roll' });
  model.dice = [6, 6, 6, 6, 6];
  model.rollsLeft = 2;

  const act = chooseAction({
    gameId: 'yacht-dice',
    state: model.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
  });
  assert.deepEqual(act, { type: 'score', category: 'yacht' });

  // Verify toggleHold converges cleanly to roll within at most 5 toggles
  model.dice = [5, 5, 5, 2, 1];
  model.held = [false, false, false, true, true]; // intentionally inverted
  model.rollsLeft = 2;

  let toggles = 0;
  let rolled = false;
  for (let i = 0; i < 8; i += 1) {
    const a = chooseAction({
      gameId: 'yacht-dice',
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
    });
    assert.ok(a, 'Expected legal action');
    const res = model.applyAction(a);
    assert.equal(res.ok, true);
    if (a.type === 'toggleHold') {
      toggles += 1;
    } else if (a.type === 'roll') {
      rolled = true;
      break;
    }
  }
  assert.equal(rolled, true, 'Should finish toggling and roll');
  assert.ok(toggles <= 5, `Expected <= 5 toggles, got ${toggles}`);
  assert.deepEqual(model.held, [true, true, true, false, false]);
});

test('Blackjack Hard: follows full Basic Strategy & legal double/bet checks', () => {
  const makeState = ({ playerCards, dealerUpRank, chips = 500, bet = 50, enableFiveCardCharlie = true }) => {
    const handEvals = [evaluateBlackjackHand(playerCards), { total: 0, isSoft: false }];
    return {
      playerCount: 2,
      options: { totalRounds: 5, enableFiveCardCharlie },
      round: 1,
      phase: 'play',
      turn: 0,
      chips: [chips, 500],
      bets: [bet, 50],
      betLocked: [true, true],
      hands: [playerCards, []],
      handEvals,
      dealerHand: [{ id: 'd1', suit: 'S', rank: dealerUpRank }, { hidden: true }],
      statuses: ['playing', 'stood'],
      resignedSides: [],
      winner: null,
    };
  };

  // Hard 16 vs dealer 6 -> stand
  assert.deepEqual(
    chooseAction({
      gameId: 'blackjack',
      state: makeState({
        playerCards: [{ rank: 10 }, { rank: 6 }],
        dealerUpRank: 6,
      }),
      side: 0,
      difficulty: 'hard',
    }),
    { type: 'stand', side: 0 },
  );

  // Hard 16 vs dealer 10 -> hit
  assert.deepEqual(
    chooseAction({
      gameId: 'blackjack',
      state: makeState({
        playerCards: [{ rank: 10 }, { rank: 6 }],
        dealerUpRank: 10,
      }),
      side: 0,
      difficulty: 'hard',
    }),
    { type: 'hit', side: 0 },
  );

  // Hard 11 vs dealer 6 (chips >= bet, 2 cards) -> double
  assert.deepEqual(
    chooseAction({
      gameId: 'blackjack',
      state: makeState({
        playerCards: [{ rank: 7 }, { rank: 4 }],
        dealerUpRank: 6,
        chips: 200,
        bet: 50,
      }),
      side: 0,
      difficulty: 'hard',
    }),
    { type: 'double', side: 0 },
  );

  // Hard 11 vs dealer 6 when chips < bet -> falls back to hit (never illegal double!)
  assert.deepEqual(
    chooseAction({
      gameId: 'blackjack',
      state: makeState({
        playerCards: [{ rank: 7 }, { rank: 4 }],
        dealerUpRank: 6,
        chips: 20,
        bet: 50,
      }),
      side: 0,
      difficulty: 'hard',
    }),
    { type: 'hit', side: 0 },
  );

  // Soft 18 (A+7) vs dealer 5: double if allowed, stand if cannot double
  assert.deepEqual(
    chooseAction({
      gameId: 'blackjack',
      state: makeState({
        playerCards: [{ rank: 1 }, { rank: 7 }],
        dealerUpRank: 5,
        chips: 200,
        bet: 50,
      }),
      side: 0,
      difficulty: 'hard',
    }),
    { type: 'double', side: 0 },
  );
  assert.deepEqual(
    chooseAction({
      gameId: 'blackjack',
      state: makeState({
        playerCards: [{ rank: 1 }, { rank: 7 }],
        dealerUpRank: 5,
        chips: 10,
        bet: 50,
      }),
      side: 0,
      difficulty: 'hard',
    }),
    { type: 'stand', side: 0 },
  );

  // Soft 18 vs dealer 10 -> hit
  assert.deepEqual(
    chooseAction({
      gameId: 'blackjack',
      state: makeState({
        playerCards: [{ rank: 1 }, { rank: 7 }],
        dealerUpRank: 10,
      }),
      side: 0,
      difficulty: 'hard',
    }),
    { type: 'hit', side: 0 },
  );

  // Five-Card Charlie: 4-card hard 14 vs dealer 6 -> hit for instant 5-card win
  assert.deepEqual(
    chooseAction({
      gameId: 'blackjack',
      state: makeState({
        playerCards: [{ rank: 3 }, { rank: 4 }, { rank: 3 }, { rank: 4 }],
        dealerUpRank: 6,
        enableFiveCardCharlie: true,
      }),
      side: 0,
      difficulty: 'hard',
    }),
    { type: 'hit', side: 0 },
  );

  // Bet phase with chips < 10 must bet exact all-in amount
  const lowChipsState = {
    playerCount: 2,
    options: { totalRounds: 5, enableFiveCardCharlie: true },
    round: 2,
    phase: 'bet',
    turn: 0,
    chips: [7, 1000],
    bets: [0, 0],
    betLocked: [false, false],
    statuses: ['betting', 'betting'],
    resignedSides: [],
    winner: null,
  };
  assert.deepEqual(
    chooseAction({ gameId: 'blackjack', state: lowChipsState, side: 0, difficulty: 'hard' }),
    { type: 'bet', side: 0, amount: 7 },
  );
});

test('Liar\'s Dice: challenges impossible bids and always produces legal higher bids', () => {
  // Opponent bids 8 sixes when totalActiveDice is 10 and we hold zero 6s and zero 1s (max possible is 5!)
  const impossibleState = {
    playerCount: 2,
    options: { startingDice: 5, wildOnes: true, allowSpotOn: true },
    phase: 'bidding',
    turn: 0,
    diceCounts: [5, 5],
    totalActiveDice: 10,
    hands: [[2, 3, 4, 5, 5], [null, null, null, null, null]],
    currentBid: { side: 1, quantity: 8, face: 6 },
    onesBroken: false,
    resignedSides: [],
    winner: null,
  };
  for (const diff of ['easy', 'medium', 'hard']) {
    assert.deepEqual(
      chooseAction({ gameId: 'liars-dice', state: impossibleState, side: 0, difficulty: diff }),
      { type: 'challenge', side: 0 },
    );
  }

  // Reasonable opening bid must be strictly valid
  const openState = {
    ...impossibleState,
    hands: [[1, 1, 5, 5, 5], [null, null, null, null, null]],
    currentBid: { side: 1, quantity: 3, face: 4 },
  };
  const act = chooseAction({ gameId: 'liars-dice', state: openState, side: 0, difficulty: 'hard' });
  assert.equal(act.type, 'bid');
  assert.equal(
    isValidHigherBid(openState.currentBid, { quantity: act.quantity, face: act.face }, openState.totalActiveDice).ok,
    true,
  );
});

test('Pepper Row: chooses lowest-spice row (tie-break highest tail on hard) and avoids 5-card bust', () => {
  // Choose row test: rows 1 and 3 both have 2 spice; row 3 has higher tail (42 > 14)
  const chooseState = {
    playerCount: 2,
    rows: [
      [55],         // 7 spice
      [12, 14],     // 2 spice, tail 14
      [11, 22],     // 10 spice
      [38, 42],     // 2 spice, tail 42
    ],
    hands: [[3, 19, 45], [{ hidden: true }]],
    pendingPicks: [null, null],
    phase: 'choose_row',
    turn: 0,
    resignedSides: [],
    winner: null,
  };
  assert.deepEqual(
    chooseAction({ gameId: 'pepper-row', state: chooseState, side: 0, difficulty: 'hard' }),
    { type: 'chooseRow', rowIndex: 3 },
  );

  // Pick card test: card 60 busts 5-card high-spice row 0; card 25 safely fits row 1 (length 1)
  const pickState = {
    playerCount: 3,
    rows: [
      [50, 51, 52, 53, 55], // len 5, spice 3+1+1+1+7 = 13!
      [20],                 // len 1, spice 3
      [70],                 // len 1
      [90],                 // len 1
    ],
    hands: [[25, 60], [{ hidden: true }], [{ hidden: true }]],
    pendingPicks: [null, null, null],
    phase: 'pick',
    turn: 0,
    resignedSides: [],
    winner: null,
  };
  assert.deepEqual(
    chooseAction({ gameId: 'pepper-row', state: pickState, side: 0, difficulty: 'hard' }),
    { type: 'pickCard', side: 0, card: 25 },
  );
});

test('Last Card: stacks +2, picks dominant color, calls LAST, and picks fewest-card swap target', () => {
  // 1. Stacks +2 when pendingDrawCount > 0 (prefers +2 over +4)
  const stackState = {
    playerCount: 2,
    hands: [
      [
        { id: 'c1', color: 'red', value: '5' },
        { id: 'c2', color: 'blue', value: 'draw2' },
        { id: 'c3', color: 'wild', value: 'wild4' },
      ],
      [{ hidden: true }, { hidden: true }, { hidden: true }],
    ],
    handCounts: [3, 3],
    topCard: { id: 't1', color: 'red', value: 'draw2' },
    activeColor: 'red',
    direction: 1,
    turn: 0,
    phase: 'play',
    pendingDrawCount: 2,
    lastVulnerable: [false, false],
    resignedSides: [],
    options: { allowDrawStacking: true, allowJumpIn: false },
    winner: null,
  };
  assert.deepEqual(
    chooseAction({ gameId: 'last-card', state: stackState, side: 0, difficulty: 'hard' }),
    { type: 'play', cardId: 'c2' },
  );

  // 2. Picks dominant color in choose_color
  const colorState = {
    ...stackState,
    phase: 'choose_color',
    pendingDrawCount: 0,
    hands: [
      [
        { id: 'c1', color: 'green', value: '3' },
        { id: 'c2', color: 'green', value: '7' },
        { id: 'c3', color: 'green', value: 'skip' },
        { id: 'c4', color: 'red', value: '2' },
      ],
      [{ hidden: true }],
    ],
  };
  assert.deepEqual(
    chooseAction({ gameId: 'last-card', state: colorState, side: 0, difficulty: 'hard' }),
    { type: 'chooseColor', color: 'green' },
  );

  // 3. Calls LAST when vulnerable
  const vulnState = {
    ...stackState,
    lastVulnerable: [true, false],
  };
  assert.deepEqual(
    chooseAction({ gameId: 'last-card', state: vulnState, side: 0, difficulty: 'hard' }),
    { type: 'callLast', side: 0 },
  );

  // 4. Picks opponent with fewest cards in choose_swap_target
  const swapState = {
    ...stackState,
    playerCount: 4,
    phase: 'choose_swap_target',
    pendingDrawCount: 0,
    handCounts: [6, 5, 1, 4],
    lastVulnerable: [false, false, false, false],
  };
  assert.deepEqual(
    chooseAction({ gameId: 'last-card', state: swapState, side: 0, difficulty: 'hard' }),
    { type: 'chooseSwapTarget', targetSide: 2 },
  );
});
