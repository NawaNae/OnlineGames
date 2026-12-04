import test from 'node:test';
import assert from 'node:assert/strict';

import { chooseAction } from '../../src/core/ai/hiddenBoardAI.js';
import { createPRNG } from '../../src/core/prng.js';
import { BanqiModel } from '../../src/games/banqi/BanqiModel.js';
import { JunqiModel } from '../../src/games/junqi/JunqiModel.js';
import { BattleshipModel } from '../../src/games/battleship/BattleshipModel.js';
import { TaiwanMonopolyModel } from '../../src/games/taiwan-monopoly/TaiwanMonopolyModel.js';

// ============================================================================
// 1. BANQI TESTS
// ============================================================================

test('Banqi: strict Fog-of-War — mutating unrevealed pieces never changes AI decision', () => {
  for (const difficulty of ['easy', 'medium', 'hard']) {
    const modelA = new BanqiModel({ seed: 20261, enableRookCharge: true, enableCavalry: true });
    const modelB = new BanqiModel({ seed: 20261, enableRookCharge: true, enableCavalry: true });

    // Flip 4 pieces identically so both sides have colors and revealed pieces
    for (const at of [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 1, c: 0 }, { r: 2, c: 3 }]) {
      assert.equal(modelA.applyAction({ type: 'flip', at }).ok, true);
      assert.equal(modelB.applyAction({ type: 'flip', at }).ok, true);
    }

    // Mutate EVERY unrevealed cell's hidden identity in modelB
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        const cell = modelB.board[r][c];
        if (cell && !cell.revealed) {
          cell.color = cell.color === 'red' ? 'black' : 'red';
          cell.type = 'K';
          cell.rank = 7;
        }
      }
    }

    const side = modelA.turn;
    const actA = chooseAction({
      gameId: 'banqi',
      model: modelA,
      state: modelA.getPublicStateFor(side),
      side,
      difficulty,
      rng: createPRNG(777),
    });
    const actB = chooseAction({
      gameId: 'banqi',
      model: modelB,
      state: modelB.getPublicStateFor(side),
      side,
      difficulty,
      rng: createPRNG(777),
    });

    assert.deepEqual(actA, actB, `Banqi ${difficulty} must ignore hidden unrevealed piece identities`);
    assert.equal(modelA.applyAction(actA).ok, true);
  }
});

test('Banqi: hard AI rescues threatened King and executes custom rules (cavalry, rookCharge, horseDiag, chainCapture)', () => {
  // (a) Threatened King escapes adjacent enemy Soldier
  const mEscape = new BanqiModel({ seed: 101 });
  mEscape.board = Array.from({ length: 4 }, () => Array(8).fill(null));
  mEscape.sideColors = ['red', 'black'];
  mEscape.turn = 0;
  mEscape.board[1][2] = { color: 'red', type: 'K', rank: 7, revealed: true };
  mEscape.board[1][3] = { color: 'black', type: 'P', rank: 1, revealed: true };
  mEscape.board[3][7] = { color: 'black', type: 'A', rank: 6, revealed: false };

  const escapeAct = chooseAction({
    gameId: 'banqi',
    model: mEscape,
    state: mEscape.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng: createPRNG(12),
  });
  assert.equal(escapeAct.type, 'move');
  assert.deepEqual(escapeAct.from, { r: 1, c: 2 });
  assert.equal(mEscape.applyAction(escapeAct).ok, true);

  // (b) Cavalry combine (P + N -> V)
  const mCav = new BanqiModel({ seed: 102, enableCavalry: true });
  mCav.board = Array.from({ length: 4 }, () => Array(8).fill(null));
  mCav.sideColors = ['red', 'black'];
  mCav.turn = 0;
  mCav.board[0][0] = { color: 'red', type: 'N', rank: 3, revealed: true };
  mCav.board[0][1] = { color: 'red', type: 'P', rank: 1, revealed: true };
  mCav.board[3][7] = { color: 'black', type: 'A', rank: 6, revealed: true };

  const cavAct = chooseAction({
    gameId: 'banqi',
    model: mCav,
    state: mCav.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng: createPRNG(13),
  });
  assert.equal(cavAct.type, 'move');
  assert.equal(mCav.applyAction(cavAct).ok, true);
  assert.equal(mCav.lastMove.type, 'combine');

  // (c) Rook charge (distance >= 2 ignoring rank eats enemy King)
  const mRook = new BanqiModel({ seed: 103, enableRookCharge: true, rookChargeIgnoreRank: true });
  mRook.board = Array.from({ length: 4 }, () => Array(8).fill(null));
  mRook.sideColors = ['red', 'black'];
  mRook.turn = 0;
  mRook.board[0][0] = { color: 'red', type: 'R', rank: 4, revealed: true };
  mRook.board[0][5] = { color: 'black', type: 'K', rank: 7, revealed: true };
  mRook.board[3][7] = { color: 'black', type: 'P', rank: 1, revealed: true };

  const rookAct = chooseAction({
    gameId: 'banqi',
    model: mRook,
    state: mRook.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng: createPRNG(14),
  });
  assert.deepEqual(rookAct, { type: 'move', from: { r: 0, c: 0 }, to: { r: 0, c: 5 } });
  assert.equal(mRook.applyAction(rookAct).ok, true);

  // (d) Chain capture: continues safe capture, then ends chain instead of jumping into a deadly trap
  const mChain = new BanqiModel({ seed: 104, enableChainCapture: true });
  mChain.board = Array.from({ length: 4 }, () => Array(8).fill(null));
  mChain.sideColors = ['red', 'black'];
  mChain.turn = 0;
  mChain.board[1][1] = { color: 'red', type: 'K', rank: 7, revealed: true };
  mChain.board[1][2] = { color: 'black', type: 'A', rank: 6, revealed: true };
  mChain.board[1][3] = { color: 'black', type: 'E', rank: 5, revealed: true };
  mChain.board[2][3] = { color: 'black', type: 'R', rank: 4, revealed: true };
  mChain.board[2][4] = { color: 'black', type: 'P', rank: 1, revealed: true };

  // Capture Advisor at (1,2) -> enters chainPos (1,2)
  assert.equal(mChain.applyAction({ type: 'move', from: { r: 1, c: 1 }, to: { r: 1, c: 2 } }).ok, true);
  assert.deepEqual(mChain.chainPos, { r: 1, c: 2 });

  // Follow-up capture of Elephant at (1,3) is safe (only R at (2,3), cannot eat K) -> AI continues!
  const chain1 = chooseAction({
    gameId: 'banqi',
    model: mChain,
    state: mChain.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng: createPRNG(15),
  });
  assert.deepEqual(chain1, { type: 'move', from: { r: 1, c: 2 }, to: { r: 1, c: 3 } });
  assert.equal(mChain.applyAction(chain1).ok, true);
  assert.deepEqual(mChain.chainPos, { r: 1, c: 3 });

  // Next capture of Rook at (2,3) puts K right next to enemy Soldier at (2,4)! Hard AI should endChain!
  const chain2 = chooseAction({
    gameId: 'banqi',
    model: mChain,
    state: mChain.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng: createPRNG(16),
  });
  assert.deepEqual(chain2, { type: 'endChain' });
  assert.equal(mChain.applyAction(chain2).ok, true);
});

test('Banqi: bot-vs-bot multi-turn legality across all difficulties with all custom options', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const model = new BanqiModel({
      seed: 3030 + diff.length,
      enableRookCharge: true,
      rookChargeIgnoreRank: true,
      enableHorseDiag: true,
      horseDiagIgnoreRank: false,
      enableCavalry: true,
      enableChainCapture: true,
    });
    const rng = createPRNG(4242);

    for (let step = 0; step < 80 && model.winner === null; step += 1) {
      const side = model.turn;
      const t0 = performance.now();
      const action = chooseAction({
        gameId: 'banqi',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      const dt = performance.now() - t0;
      assert.ok(action, `Banqi ${diff} returned null while game active`);
      assert.ok(dt <= 140, `Banqi ${diff} exceeded time budget: ${dt.toFixed(1)}ms`);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Banqi ${diff} illegal action: ${JSON.stringify(action)} -> ${res.error}`);
    }
  }
});

// ============================================================================
// 2. JUNQI TESTS
// ============================================================================

test('Junqi: setup -> playing bot-vs-bot turns across all difficulties with zero setup loops', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const model = new JunqiModel({ seed: 5050 + diff.length });
    const rng = createPRNG(9090);

    // Setup phase must finish quickly for both sides without looping
    let setupSteps = 0;
    while (model.phase === 'setup') {
      setupSteps += 1;
      assert.ok(setupSteps <= 30, `Junqi ${diff} looped in setup phase!`);
      for (const side of [0, 1]) {
        if (model.ready[side]) continue;
        const act = chooseAction({
          gameId: 'junqi',
          model,
          state: model.getPublicStateFor(side),
          side,
          difficulty: diff,
          rng,
        });
        assert.ok(act, `Junqi ${diff} setup returned null for side ${side}`);
        const res = model.applyAction(act);
        assert.equal(res.ok, true, `Junqi ${diff} illegal setup action: ${res.error}`);
      }
    }

    assert.equal(model.phase, 'playing');

    // On medium/hard, verify all 3 Mines guard the Flag on side 0!
    if (diff !== 'easy') {
      const flagC = model.board[11][1]?.type === 'FLAG' ? 1 : 3;
      const guards = [
        model.board[11][flagC - 1],
        model.board[11][flagC + 1],
        model.board[10][flagC],
      ];
      assert.ok(guards.every((g) => g && g.type === 'MINE'), `Junqi ${diff} should guard Flag with Mines`);
    }

    // Playing phase bot-vs-bot
    for (let turn = 0; turn < 80 && model.winner === null; turn += 1) {
      const side = model.turn;
      const t0 = performance.now();
      const act = chooseAction({
        gameId: 'junqi',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      const dt = performance.now() - t0;
      assert.ok(act, `Junqi ${diff} returned null during playing phase`);
      assert.ok(dt <= 140, `Junqi ${diff} exceeded time budget: ${dt.toFixed(1)}ms`);
      const res = model.applyAction(act);
      assert.equal(res.ok, true, `Junqi ${diff} illegal move: ${res.error}`);
    }
  }
});

test('Junqi: hard AI immediately captures revealed enemy Flag when reachable', () => {
  const model = new JunqiModel({ seed: 77, autoStart: true });
  model.board = Array.from({ length: 12 }, () => Array(5).fill(null));
  model.turn = 0;
  model.flagRevealed = [false, true];
  model.board[11][1] = { side: 0, type: 'FLAG', rank: 0 };
  model.board[0][3] = { side: 1, type: 'FLAG', rank: 0 };
  model.board[1][3] = { side: 0, type: 'PLATOON', rank: 33 };
  model.board[2][2] = { side: 1, type: 'COMMANDER', rank: 40 };

  const act = chooseAction({
    gameId: 'junqi',
    model,
    state: model.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng: createPRNG(3),
  });
  assert.deepEqual(act, { type: 'move', from: { r: 1, c: 3 }, to: { r: 0, c: 3 } });
  const res = model.applyAction(act);
  assert.equal(res.ok, true);
  assert.equal(model.winner, 0);
});

// ============================================================================
// 3. BATTLESHIP TESTS
// ============================================================================

test('Battleship: full setup -> playing bot-vs-bot match to completion across all difficulties', () => {
  for (const diff of ['easy', 'medium', 'hard']) {
    const model = new BattleshipModel({ seed: 1111 + diff.length });
    const rng = createPRNG(2222);

    // Setup
    for (const side of [0, 1]) {
      const act = chooseAction({
        gameId: 'battleship',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      assert.deepEqual(act, { type: 'ready', side });
      assert.equal(model.applyAction(act).ok, true);
    }
    assert.equal(model.phase, 'playing');

    let shots = 0;
    while (model.winner === null && shots < 250) {
      shots += 1;
      const side = model.turn;
      const t0 = performance.now();
      const act = chooseAction({
        gameId: 'battleship',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      const dt = performance.now() - t0;
      assert.ok(act && act.type === 'fire', `Battleship ${diff} must return fire action`);
      assert.ok(dt <= 140, `Battleship ${diff} exceeded time budget: ${dt.toFixed(1)}ms`);
      const res = model.applyAction(act);
      assert.equal(res.ok, true, `Battleship ${diff} illegal shot: ${res.error}`);
    }

    assert.ok(model.winner === 0 || model.winner === 1, `Battleship ${diff} must finish cleanly`);
  }
});

test('Battleship: hard Bayesian heatmap targets adjacent & aligned cells on active hits', () => {
  const model = new BattleshipModel({ seed: 8888 });
  model.applyAction({ type: 'ready', side: 0 });
  model.applyAction({ type: 'ready', side: 1 });

  // Place enemy carrier horizontally at (4, 3..7) and register 1 hit at (4, 4)
  model.ships[1] = [
    { id: 'carrier', name: '航空母艦', size: 5, r: 4, c: 3, horizontal: true },
    { id: 'battleship', name: '戰艦', size: 4, r: 0, c: 0, horizontal: true },
    { id: 'cruiser', name: '巡洋艦', size: 3, r: 2, c: 0, horizontal: true },
    { id: 'submarine', name: '潛水艇', size: 3, r: 7, c: 0, horizontal: true },
    { id: 'destroyer', name: '驅逐艦', size: 2, r: 9, c: 0, horizontal: true },
  ];
  model.shots[0][4][4] = 'hit';

  const act1 = chooseAction({
    gameId: 'battleship',
    model,
    state: model.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng: createPRNG(55),
  });
  const manhattan1 = Math.abs(act1.r - 4) + Math.abs(act1.c - 4);
  assert.equal(manhattan1, 1, `Expected shot orthogonally adjacent to (4,4), got (${act1.r},${act1.c})`);

  // With two aligned horizontal hits at (4,4) and (4,5), Hard AI MUST extend the horizontal line to (4,3) or (4,6)!
  model.shots[0][4][5] = 'hit';
  const act2 = chooseAction({
    gameId: 'battleship',
    model,
    state: model.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng: createPRNG(56),
  });
  assert.equal(act2.r, 4, `Expected horizontal line continuation on row 4, got (${act2.r},${act2.c})`);
  assert.ok(act2.c === 3 || act2.c === 6, `Expected col 3 or 6, got col ${act2.c}`);
});

// ============================================================================
// 4. TAIWAN MONOPOLY TESTS
// ============================================================================

test('Taiwan Monopoly: full 2-player and 4-player bot-vs-bot simulations finish cleanly with 0 stuck loops', () => {
  const configs = [
    { playerCount: 2, maxRounds: 15, allowMultiUpgrade: false, diff: 'hard', seed: 4001 },
    { playerCount: 2, maxRounds: 15, allowMultiUpgrade: true, diff: 'medium', seed: 4002 },
    { playerCount: 4, maxRounds: 15, allowMultiUpgrade: false, diff: 'hard', seed: 4003 },
    { playerCount: 4, maxRounds: 15, allowMultiUpgrade: true, diff: 'easy', seed: 4004 },
  ];

  for (const cfg of configs) {
    const model = new TaiwanMonopolyModel({
      playerCount: cfg.playerCount,
      maxRounds: cfg.maxRounds,
      allowMultiUpgrade: cfg.allowMultiUpgrade,
      seed: cfg.seed,
    });
    const rng = createPRNG(cfg.seed + 99);

    let steps = 0;
    const maxSteps = cfg.playerCount * cfg.maxRounds * 14;
    while (model.winner === null && steps < maxSteps) {
      steps += 1;
      const side = model.pendingTrade ? model.pendingTrade.toSide : model.turn;
      const t0 = performance.now();
      const action = chooseAction({
        gameId: 'taiwan-monopoly',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: cfg.diff,
        rng,
      });
      const dt = performance.now() - t0;
      assert.ok(action, `Taiwan Monopoly (${cfg.playerCount}P ${cfg.diff}) returned null at step ${steps}`);
      assert.ok(dt <= 140, `Taiwan Monopoly exceeded time budget: ${dt.toFixed(1)}ms`);
      const res = model.applyAction(action);
      assert.equal(
        res.ok,
        true,
        `Taiwan Monopoly illegal action ${JSON.stringify(action)} in phase=${model.phase}: ${res.error}`,
      );
    }

    assert.notEqual(
      model.winner,
      null,
      `Taiwan Monopoly (${cfg.playerCount}P ${cfg.diff}) did not finish within ${maxSteps} steps (round=${model.round})`,
    );
  }
});

test('Taiwan Monopoly: handles pendingToll, debt resolution chain, pendingTrade, hospital, transit, rest, temple, and ETFs', () => {
  const rng = createPRNG(12345);

  // 1. pendingToll
  const mToll = new TaiwanMonopolyModel({ playerCount: 2, seed: 701 });
  mToll.phase = 'post_roll';
  mToll.tiles[1].owner = 1;
  mToll.players[0].pos = 1;
  mToll.pendingToll = { tileId: 1, toSide: 1, amount: 200 };
  const tollAct = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mToll,
    state: mToll.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(tollAct, { type: 'payToll', side: 0 });
  assert.equal(mToll.applyAction(tollAct).ok, true);

  // 2. Debt resolution order: ETF -> mortgage -> quickSell -> declareBankrupt
  const mDebt = new TaiwanMonopolyModel({ playerCount: 2, seed: 702 });
  mDebt.players[0].cash = -3000;
  mDebt.players[0].etfHoldings['0050'] = 2;
  mDebt.players[0].etfCostBasis['0050'] = 400;
  mDebt.tiles[10].owner = 0; // cheap tile (700)
  mDebt.mustResolveDebt = true;

  // Step 2a: sells ETF first
  const d1 = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mDebt,
    state: mDebt.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.equal(d1.type, 'tradeStock');
  assert.ok(d1.delta < 0);
  assert.equal(mDebt.applyAction(d1).ok, true);

  // Step 2b: mortgages property next
  const d2 = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mDebt,
    state: mDebt.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(d2, { type: 'mortgage', side: 0, tileId: 10 });
  assert.equal(mDebt.applyAction(d2).ok, true);

  // Step 2c: quickSells mortgaged property (net > 0: 80% - 70% = 10%)
  const d3 = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mDebt,
    state: mDebt.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(d3, { type: 'quickSell', side: 0, tileId: 10 });
  assert.equal(mDebt.applyAction(d3).ok, true);

  // Step 2d: no assets left, still cash < 0 -> declares bankrupt
  const d4 = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mDebt,
    state: mDebt.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(d4, { type: 'declareBankrupt', side: 0 });
  assert.equal(mDebt.applyAction(d4).ok, true);
  assert.equal(mDebt.winner, 1);

  // 3. pendingTrade evaluation (accept great deal, reject ripoff)
  const mTrade = new TaiwanMonopolyModel({ playerCount: 2, seed: 703 });
  mTrade.tiles[10].owner = 1; // 玉里 price 700
  // Great offer to buy side 1's property at 1500 (>2x value!)
  assert.equal(
    mTrade.applyAction({ type: 'proposeTrade', side: 0, toSide: 1, tileId: 10, direction: 'buy', price: 1500 }).ok,
    true,
  );
  const trAccept = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mTrade,
    state: mTrade.getPublicStateFor(1),
    side: 1,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(trAccept, { type: 'respondTrade', side: 1, accept: true });
  assert.equal(mTrade.applyAction(trAccept).ok, true);
  assert.equal(mTrade.tiles[10].owner, 0);

  // Lowball offer to buy side 0's tile 1 (松山 1950) for 500 -> rejected!
  mTrade.tiles[1].owner = 0;
  mTrade.turn = 1;
  mTrade.tradeUsedThisTurn = false;
  assert.equal(
    mTrade.applyAction({ type: 'proposeTrade', side: 1, toSide: 0, tileId: 1, direction: 'buy', price: 500 }).ok,
    true,
  );
  const trReject = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mTrade,
    state: mTrade.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(trReject, { type: 'respondTrade', side: 0, accept: false });
  assert.equal(mTrade.applyAction(trReject).ok, true);

  // 4. Hospital discharge vs skip
  const mHosp = new TaiwanMonopolyModel({ playerCount: 2, seed: 704 });
  mHosp.players[0].pos = 9;
  mHosp.players[0].hospitalTurns = 1;
  mHosp.players[0].cash = 800;
  const hDis = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mHosp,
    state: mHosp.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(hDis, { type: 'hospitalDischarge', side: 0 });
  assert.equal(mHosp.applyAction(hDis).ok, true);

  mHosp.players[0].hospitalTurns = 1;
  mHosp.players[0].cash = 200;
  const hSkip = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mHosp,
    state: mHosp.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(hSkip, { type: 'hospitalSkip', side: 0 });
  assert.equal(mHosp.applyAction(hSkip).ok, true);

  // 5. Transit corner (tile 16), Rest corner (tile 25), Temple tile (tile 14)
  const mSpecial = new TaiwanMonopolyModel({ playerCount: 2, seed: 705 });
  mSpecial.phase = 'post_roll';
  mSpecial.players[0].pos = 16;
  const flyAct = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mSpecial,
    state: mSpecial.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.equal(flyAct.type, 'transitFly');
  assert.notEqual(flyAct.targetTileId, 9);
  assert.notEqual(flyAct.targetTileId, 16);
  assert.equal(mSpecial.applyAction(flyAct).ok, true);

  const mRest = new TaiwanMonopolyModel({ playerCount: 2, seed: 706 });
  mRest.phase = 'post_roll';
  mRest.players[0].pos = 25;
  const restAct = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mRest,
    state: mRest.getPublicStateFor(0),
    side: 0,
    difficulty: 'medium',
    rng,
  });
  assert.deepEqual(restAct, { type: 'restLottery', side: 0 });
  assert.equal(mRest.applyAction(restAct).ok, true);

  const mTemple = new TaiwanMonopolyModel({ playerCount: 2, seed: 707 });
  mTemple.phase = 'post_roll';
  mTemple.players[0].pos = 14; // 屏東 福安宮
  const templeAct = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mTemple,
    state: mTemple.getPublicStateFor(0),
    side: 0,
    difficulty: 'medium',
    rng,
  });
  assert.deepEqual(templeAct, { type: 'drawTemple', side: 0 });
  assert.equal(mTemple.applyAction(templeAct).ok, true);

  // 6. ETF profit-taking does NOT re-buy in the same round (zero loop guarantee)
  const mEtf = new TaiwanMonopolyModel({ playerCount: 2, seed: 708 });
  mEtf.players[0].etfHoldings['0050'] = 5;
  mEtf.players[0].etfCostBasis['0050'] = 700; // current price 200 * 5 = 1000 (+42% profit!)
  const sellAct = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mEtf,
    state: mEtf.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(sellAct, { type: 'tradeStock', side: 0, code: '0050', delta: -5 });
  assert.equal(mEtf.applyAction(sellAct).ok, true);

  const nextAct = chooseAction({
    gameId: 'taiwan-monopoly',
    model: mEtf,
    state: mEtf.getPublicStateFor(0),
    side: 0,
    difficulty: 'hard',
    rng,
  });
  assert.deepEqual(nextAct, { type: 'roll', side: 0 });
  assert.equal(mEtf.applyAction(nextAct).ok, true);
});
