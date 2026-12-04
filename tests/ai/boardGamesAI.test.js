import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { chooseAction } from '../../src/core/ai/boardGamesAI.js';
import { nowMs } from '../../src/core/ai/aiCore.js';
import { createPRNG } from '../../src/core/prng.js';

import { XiangqiModel } from '../../src/games/xiangqi/XiangqiModel.js';
import { ChessModel } from '../../src/games/chess/ChessModel.js';
import { GomokuModel } from '../../src/games/gomoku/GomokuModel.js';
import { ReversiModel } from '../../src/games/reversi/ReversiModel.js';
import { GoModel } from '../../src/games/go/GoModel.js';
import {
  ChineseCheckersModel,
  CORNER_ZONES,
  HOLE_MAP,
} from '../../src/games/chinese-checkers/ChineseCheckersModel.js';

const DIFFICULTIES = ['easy', 'medium', 'hard'];

function emptyGrid(rows, cols) {
  return Array.from({ length: rows }, () => Array(cols).fill(null));
}

describe('boardGamesAI — Edge Cases & Dispatcher', () => {
  it('returns null for unknown gameId, finished game, or wrong turn', () => {
    const chess = new ChessModel();
    assert.equal(chooseAction({ gameId: 'unknown-game', model: chess, state: chess.getState(), side: 0 }), null);
    assert.equal(chooseAction({ gameId: 'chess', model: chess, state: chess.getState(), side: 1 }), null);

    const finishedState = { ...chess.getState(), winner: 0 };
    assert.equal(chooseAction({ gameId: 'chess', model: chess, state: finishedState, side: 0 }), null);
  });
});

describe('boardGamesAI — Xiangqi', () => {
  it('returns legal moves across easy/medium/hard within time budget', () => {
    for (const difficulty of DIFFICULTIES) {
      const model = new XiangqiModel();
      const rng = createPRNG(101);
      const t0 = nowMs();
      const action = chooseAction({
        gameId: 'xiangqi',
        model,
        state: model.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng,
      });
      const elapsed = nowMs() - t0;
      assert.ok(action && action.type === 'move', `Expected move for ${difficulty}`);
      assert.ok(elapsed < 160, `Xiangqi ${difficulty} too slow: ${elapsed.toFixed(1)}ms`);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Illegal move in Xiangqi (${difficulty}): ${res.error}`);
    }
  });

  it('captures hanging enemy Chariot on medium & hard', () => {
    for (const difficulty of ['medium', 'hard']) {
      const model = new XiangqiModel();
      const board = emptyGrid(10, 9);
      board[9][4] = { side: 0, type: 'K' };
      board[0][3] = { side: 1, type: 'K' };
      board[5][4] = { side: 0, type: 'R' };
      board[5][7] = { side: 1, type: 'R' }; // Undefended Black Chariot on same rank!
      board[0][4] = { side: 1, type: 'A' };
      model.deserialize({ board, turn: 0, winner: null, moveCount: 10 });

      const action = chooseAction({
        gameId: 'xiangqi',
        model,
        state: model.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(7),
      });
      assert.deepEqual(action.from, { r: 5, c: 4 });
      assert.deepEqual(action.to, { r: 5, c: 7 });
      assert.equal(model.applyAction(action).ok, true);
    }
  });

  it('delivers checkmate in 1 on medium & hard', () => {
    for (const difficulty of ['medium', 'hard']) {
      const model = new XiangqiModel();
      const board = emptyGrid(10, 9);
      // Black King trapped on (0, 3) with own Advisors blocking (1,4) and Red King controlling col 4
      board[9][4] = { side: 0, type: 'K' };
      board[0][3] = { side: 1, type: 'K' };
      board[1][3] = { side: 0, type: 'P' }; // Red pawn protects (0,3)? No, pawn moves up, let's build classic double-chariot mate!
      // Clean double-chariot ladder mate:
      board[1][3] = null;
      board[1][0] = { side: 0, type: 'R' }; // Controls entire row 1
      board[2][8] = { side: 0, type: 'R' }; // Moves to (0, 8) for instant checkmate!
      model.deserialize({ board, turn: 0, winner: null, moveCount: 20 });

      const action = chooseAction({
        gameId: 'xiangqi',
        model,
        state: model.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(11),
      });
      const res = model.applyAction(action);
      assert.equal(res.ok, true);
      assert.equal(model.winner, 0, `Expected Xiangqi mate-in-1 for ${difficulty}, got ${JSON.stringify(action)}`);
    }
  });

  it('completes a multi-move bot-vs-bot smoke simulation legally', () => {
    const model = new XiangqiModel();
    const rng = createPRNG(42);
    for (let ply = 0; ply < 16 && model.winner === null; ply += 1) {
      const side = model.turn;
      const diff = ply % 2 === 0 ? 'medium' : 'easy';
      const action = chooseAction({
        gameId: 'xiangqi',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      assert.ok(action, `No move at ply ${ply}`);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Illegal move at ply ${ply}: ${res.error}`);
    }
  });
});

describe('boardGamesAI — Chess', () => {
  it('returns legal moves across easy/medium/hard within time budget', () => {
    for (const difficulty of DIFFICULTIES) {
      const model = new ChessModel();
      const t0 = nowMs();
      const action = chooseAction({
        gameId: 'chess',
        model,
        state: model.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(202),
      });
      const elapsed = nowMs() - t0;
      assert.ok(action && action.type === 'move');
      assert.ok(elapsed < 160, `Chess ${difficulty} too slow: ${elapsed.toFixed(1)}ms`);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Illegal move in Chess (${difficulty}): ${res.error}`);
    }
  });

  it('captures hanging enemy Queen on hard', () => {
    const model = new ChessModel();
    const board = emptyGrid(8, 8);
    board[7][4] = { side: 0, type: 'K' };
    board[0][4] = { side: 1, type: 'K' };
    board[4][3] = { side: 0, type: 'R' };
    board[4][7] = { side: 1, type: 'Q' }; // Hanging Black Queen!
    model.deserialize({
      board,
      turn: 0,
      castling: { wK: false, wQ: false, bK: false, bQ: false },
      enPassant: null,
      winner: null,
      status: 'playing',
    });

    const action = chooseAction({
      gameId: 'chess',
      model,
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(9),
    });
    assert.deepEqual(action.from, { r: 4, c: 3 });
    assert.deepEqual(action.to, { r: 4, c: 7 });
    assert.equal(model.applyAction(action).ok, true);
  });

  it('delivers checkmate in 1 on medium & hard', () => {
    for (const difficulty of ['medium', 'hard']) {
      const model = new ChessModel();
      const board = emptyGrid(8, 8);
      // Back-rank checkmate: Black King at (0,7) boxed in by pawns (1,6),(1,7); White Rook at (7,0) -> (0,0)
      board[7][4] = { side: 0, type: 'K' };
      board[0][7] = { side: 1, type: 'K' };
      board[1][6] = { side: 1, type: 'P' };
      board[1][7] = { side: 1, type: 'P' };
      board[7][0] = { side: 0, type: 'R' };
      model.deserialize({
        board,
        turn: 0,
        castling: { wK: false, wQ: false, bK: false, bQ: false },
        enPassant: null,
        winner: null,
        status: 'playing',
      });

      const action = chooseAction({
        gameId: 'chess',
        model,
        state: model.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(13),
      });
      const res = model.applyAction(action);
      assert.equal(res.ok, true);
      assert.equal(model.winner, 0, `Expected Chess mate-in-1 for ${difficulty}`);
      assert.equal(model.status, 'checkmate');
    }
  });

  it('promotes pawn cleanly on hard', () => {
    const model = new ChessModel();
    const board = emptyGrid(8, 8);
    board[7][4] = { side: 0, type: 'K' };
    board[0][2] = { side: 1, type: 'K' }; // Threatens to block/capture pawn if White delays!
    board[1][0] = { side: 0, type: 'P' };
    model.deserialize({
      board,
      turn: 0,
      castling: { wK: false, wQ: false, bK: false, bQ: false },
      enPassant: null,
      winner: null,
      status: 'playing',
    });

    const action = chooseAction({
      gameId: 'chess',
      model,
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(17),
    });
    assert.deepEqual(action.from, { r: 1, c: 0 });
    assert.deepEqual(action.to, { r: 0, c: 0 });
    assert.equal(action.promotion, 'Q');
    assert.equal(model.applyAction(action).ok, true);
  });

  it('completes a multi-move bot-vs-bot smoke simulation legally', () => {
    const model = new ChessModel();
    const rng = createPRNG(77);
    for (let ply = 0; ply < 20 && model.winner === null; ply += 1) {
      const side = model.turn;
      const diff = ply % 2 === 0 ? 'hard' : 'medium';
      const action = chooseAction({
        gameId: 'chess',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      assert.ok(action, `No Chess move at ply ${ply}`);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Illegal Chess move at ply ${ply}: ${res.error}`);
    }
  });
});

describe('boardGamesAI — Gomoku', () => {
  it('returns legal moves across easy/medium/hard including empty board', () => {
    for (const difficulty of DIFFICULTIES) {
      const model = new GomokuModel({ size: 15 });
      const action = chooseAction({
        gameId: 'gomoku',
        model,
        state: model.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(303),
      });
      assert.equal(action.type, 'place');
      assert.deepEqual({ r: action.r, c: action.c }, { r: 7, c: 7 });
      assert.equal(model.applyAction(action).ok, true);
    }
  });

  it('immediately wins on 4-in-a-row (contiguous and split) on medium & hard', () => {
    for (const difficulty of ['medium', 'hard']) {
      // Contiguous 4-in-a-row
      const m1 = new GomokuModel({ size: 15 });
      const b1 = emptyGrid(15, 15);
      b1[7][4] = 0; b1[7][5] = 0; b1[7][6] = 0; b1[7][7] = 0;
      b1[7][3] = 1; // Blocked on left, only (7,8) wins!
      b1[8][4] = 1; b1[8][5] = 1; b1[8][6] = 1;
      m1.deserialize({ size: 15, board: b1, turn: 0, winner: null, moveCount: 8 });

      const a1 = chooseAction({
        gameId: 'gomoku',
        model: m1,
        state: m1.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(5),
      });
      assert.deepEqual(a1, { type: 'place', r: 7, c: 8 });
      assert.equal(m1.applyAction(a1).ok, true);
      assert.equal(m1.winner, 0);

      // Split-4 (XX_XX)
      const m2 = new GomokuModel({ size: 15 });
      const b2 = emptyGrid(15, 15);
      b2[5][5] = 0; b2[5][6] = 0; b2[5][8] = 0; b2[5][9] = 0;
      b2[6][5] = 1; b2[6][6] = 1; b2[6][7] = 1; b2[6][8] = 1; // Opponent also has 4!
      m2.deserialize({ size: 15, board: b2, turn: 0, winner: null, moveCount: 8 });

      const a2 = chooseAction({
        gameId: 'gomoku',
        model: m2,
        state: m2.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(5),
      });
      assert.deepEqual(a2, { type: 'place', r: 5, c: 7 });
      assert.equal(m2.applyAction(a2).ok, true);
      assert.equal(m2.winner, 0);
    }
  });

  it('immediately blocks opponent 4-in-a-row threat on medium & hard', () => {
    for (const difficulty of ['medium', 'hard']) {
      const model = new GomokuModel({ size: 15 });
      const board = emptyGrid(15, 15);
      // Black (0) has 4 in a row on col 7 blocked at top (3,7) -> must block (8,7)!
      board[3][7] = 1;
      board[4][7] = 0; board[5][7] = 0; board[6][7] = 0; board[7][7] = 0;
      board[4][5] = 1; board[5][5] = 1;
      model.deserialize({ size: 15, board, turn: 1, winner: null, moveCount: 7 });

      const action = chooseAction({
        gameId: 'gomoku',
        model,
        state: model.getPublicStateFor(1),
        side: 1,
        difficulty,
        rng: createPRNG(19),
      });
      assert.deepEqual(action, { type: 'place', r: 8, c: 7 });
      assert.equal(model.applyAction(action).ok, true);
    }
  });

  it('completes a multi-move bot-vs-bot smoke simulation legally', () => {
    const model = new GomokuModel({ size: 15 });
    const rng = createPRNG(88);
    for (let ply = 0; ply < 24 && model.winner === null; ply += 1) {
      const side = model.turn;
      const diff = ply % 2 === 0 ? 'hard' : 'medium';
      const t0 = nowMs();
      const action = chooseAction({
        gameId: 'gomoku',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      assert.ok(nowMs() - t0 < 150, `Gomoku move too slow at ply ${ply}`);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Illegal Gomoku move at ply ${ply}: ${res.error}`);
    }
  });
});

describe('boardGamesAI — Reversi', () => {
  it('returns legal moves across easy/medium/hard within time budget', () => {
    for (const difficulty of DIFFICULTIES) {
      const model = new ReversiModel();
      const t0 = nowMs();
      const action = chooseAction({
        gameId: 'reversi',
        model,
        state: model.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(404),
      });
      assert.ok(nowMs() - t0 < 150);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Illegal Reversi move (${difficulty}): ${res.error}`);
    }
  });

  it('grabs open corner (0,0) over X-square on medium & hard', () => {
    for (const difficulty of ['medium', 'hard']) {
      const model = new ReversiModel();
      const board = emptyGrid(8, 8);
      // Corner (0,0) is open; Black can play (0,0) flipping (1,1) and (0,1), OR play X-square (1,6) flipping (2,5)
      board[0][1] = 1; board[0][2] = 0;
      board[1][1] = 1; board[2][2] = 0;
      board[2][5] = 1; board[3][4] = 0;
      board[3][3] = 0; board[4][4] = 1; board[4][3] = 0; board[3][5] = 1;
      model.deserialize({ board, turn: 0, winner: null, moveCount: 10 });

      const action = chooseAction({
        gameId: 'reversi',
        model,
        state: model.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(21),
      });
      assert.deepEqual(action, { type: 'place', r: 0, c: 0 });
      assert.equal(model.applyAction(action).ok, true);
    }
  });

  it('completes a full bot-vs-bot Reversi game (including exact endgame <= 10 empty)', () => {
    const model = new ReversiModel();
    const rng = createPRNG(99);
    let moves = 0;
    while (model.winner === null && moves < 70) {
      const side = model.turn;
      const diff = side === 0 ? 'hard' : 'medium';
      const t0 = nowMs();
      const action = chooseAction({
        gameId: 'reversi',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      assert.ok(nowMs() - t0 < 150, `Reversi move too slow at move ${moves}`);
      assert.ok(action);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Illegal Reversi move at move ${moves}: ${res.error}`);
      moves += 1;
    }
    assert.notEqual(model.winner, null, 'Full Reversi game should finish');
  });
});

describe('boardGamesAI — Go', () => {
  it('supports 9x9, 13x13, and 19x19 across easy/medium/hard within time budget', () => {
    for (const size of [9, 13, 19]) {
      for (const difficulty of DIFFICULTIES) {
        const model = new GoModel({ size });
        const t0 = nowMs();
        const action = chooseAction({
          gameId: 'go',
          model,
          state: model.getPublicStateFor(0),
          side: 0,
          difficulty,
          rng: createPRNG(500 + size),
        });
        const elapsed = nowMs() - t0;
        assert.ok(action && (action.type === 'place' || action.type === 'pass'));
        assert.ok(elapsed < 160, `Go ${size}x${size} ${difficulty} too slow: ${elapsed.toFixed(1)}ms`);
        const res = model.applyAction(action);
        assert.equal(res.ok, true, `Illegal Go ${size}x${size} (${difficulty}): ${res.error}`);
      }
    }
  });

  it('captures enemy stone in atari on medium & hard', () => {
    for (const difficulty of ['medium', 'hard']) {
      const model = new GoModel({ size: 9 });
      const board = emptyGrid(9, 9);
      // White stone at (4,4) surrounded by Black at (3,4),(5,4),(4,3) -> only liberty is (4,5)!
      board[4][4] = 1;
      board[3][4] = 0;
      board[5][4] = 0;
      board[4][3] = 0;
      model.deserialize({ size: 9, komi: 6.5, board, turn: 0, captures: [0, 0], consecutivePasses: 0, winner: null });

      const action = chooseAction({
        gameId: 'go',
        model,
        state: model.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(31),
      });
      assert.deepEqual(action, { type: 'place', r: 4, c: 5 });
      assert.equal(model.applyAction(action).ok, true);
      assert.equal(model.captures[0], 1);
    }
  });

  it('strictly avoids suicide and Simple Ko illegal retakes', () => {
    // 1. Suicide test: only empty cell (0,0) is surrounded by enemy stones at (0,1) and (1,0) with extra liberties
    const mSuicide = new GoModel({ size: 9 });
    const bS = Array.from({ length: 9 }, () => Array(9).fill(1));
    bS[0][0] = null; // Suicide for Black (0)
    bS[8][8] = null; // Legal spot for Black (0)
    bS[8][7] = 0;
    mSuicide.deserialize({ size: 9, komi: 6.5, board: bS, turn: 0, captures: [0, 0], consecutivePasses: 0, winner: null });

    const aS = chooseAction({
      gameId: 'go',
      model: mSuicide,
      state: mSuicide.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(33),
    });
    assert.notDeepEqual(aS, { type: 'place', r: 0, c: 0 });
    assert.equal(mSuicide.applyAction(aS).ok, true);

    // 2. Simple Ko test: set up actual Ko shape and trigger capture so prevBoardHash blocks immediate recapture
    const mKo = new GoModel({ size: 9 });
    const bKo = emptyGrid(9, 9);
    // Classic Ko around (4,4) and (4,5):
    // Black at (3,4), (5,4), (4,3); White at (4,4)
    // White at (3,5), (5,5), (4,6); (4,5) empty
    bKo[3][4] = 0; bKo[5][4] = 0; bKo[4][3] = 0;
    bKo[4][4] = 1;
    bKo[3][5] = 1; bKo[5][5] = 1; bKo[4][6] = 1;
    mKo.deserialize({ size: 9, komi: 6.5, board: bKo, turn: 0, captures: [0, 0], consecutivePasses: 0, winner: null });

    // Black captures at (4,5), creating Ko banning White from playing (4,4) immediately!
    assert.equal(mKo.applyAction({ type: 'place', r: 4, c: 5 }).ok, true);
    assert.equal(mKo.board[4][4], null);
    assert.equal(mKo.turn, 1);

    for (const difficulty of DIFFICULTIES) {
      const aKo = chooseAction({
        gameId: 'go',
        model: mKo,
        state: mKo.getPublicStateFor(1),
        side: 1,
        difficulty,
        rng: createPRNG(37),
      });
      assert.notDeepEqual(aKo, { type: 'place', r: 4, c: 4 }, `Go (${difficulty}) tried illegal Ko retake!`);
      // Test on cloned model so loop checks all difficulties
      const clone = new GoModel({ size: 9 });
      clone.deserialize(mKo.serialize());
      assert.equal(clone.applyAction(aKo).ok, true);
    }
  });

  it('passes smartly when opponent passed and only own true eye remains', () => {
    const model = new GoModel({ size: 9 });
    const board = Array.from({ length: 9 }, () => Array(9).fill(0));
    board[0][0] = null; // Own true eye for Black
    board[4][4] = null; // Own true eye for Black
    model.deserialize({
      size: 9,
      komi: 6.5,
      board,
      turn: 0,
      captures: [0, 0],
      consecutivePasses: 1,
      winner: null,
    });

    const action = chooseAction({
      gameId: 'go',
      model,
      state: model.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(41),
    });
    assert.deepEqual(action, { type: 'pass' });
    assert.equal(model.applyAction(action).ok, true);
    assert.equal(model.winner, 0);
  });

  it('completes a multi-move bot-vs-bot smoke simulation legally on 9x9', () => {
    const model = new GoModel({ size: 9 });
    const rng = createPRNG(123);
    for (let ply = 0; ply < 24 && model.winner === null; ply += 1) {
      const side = model.turn;
      const diff = ply % 2 === 0 ? 'hard' : 'medium';
      const action = chooseAction({
        gameId: 'go',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      assert.ok(action);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Illegal Go move at ply ${ply}: ${res.error}`);
    }
  });
});

describe('boardGamesAI — Chinese Checkers', () => {
  it('returns legal moves across easy/medium/hard and 2/3/4/6 players', () => {
    for (const playerCount of [2, 3, 4, 6]) {
      for (const difficulty of DIFFICULTIES) {
        const model = new ChineseCheckersModel({ playerCount });
        const t0 = nowMs();
        const action = chooseAction({
          gameId: 'chinese-checkers',
          model,
          state: model.getPublicStateFor(0),
          side: 0,
          difficulty,
          rng: createPRNG(600 + playerCount),
        });
        assert.ok(nowMs() - t0 < 150, `CC ${playerCount}p ${difficulty} too slow`);
        assert.equal(action?.type, 'move');
        const res = model.applyAction(action);
        assert.equal(res.ok, true, `Illegal CC move (${playerCount}p, ${difficulty}): ${res.error}`);
      }
    }
  });

  it('advances toward goal zone and takes immediate winning move on medium & hard', () => {
    // 1. Opening move advances north (decreases r for side 0 starting in south)
    const openingModel = new ChineseCheckersModel({ playerCount: 2 });
    const openAction = chooseAction({
      gameId: 'chinese-checkers',
      model: openingModel,
      state: openingModel.getPublicStateFor(0),
      side: 0,
      difficulty: 'hard',
      rng: createPRNG(51),
    });
    const fromH = HOLE_MAP.get(openAction.from);
    const toH = HOLE_MAP.get(openAction.to);
    assert.ok(toH.r < fromH.r, `Expected side 0 to advance north: ${openAction.from} -> ${openAction.to}`);
    assert.equal(openingModel.applyAction(openAction).ok, true);

    // 2. Immediate win: 9 of 10 north goal holes filled, 10th marble right adjacent to last open goal hole!
    for (const difficulty of ['medium', 'hard']) {
      const winModel = new ChineseCheckersModel({ playerCount: 2 });
      const st = winModel.serialize();
      for (const k of Object.keys(st.board)) st.board[k] = null;
      const northKeys = CORNER_ZONES.north;
      // Find the entrance hole (largest r in north, r = -5) to leave open
      const sortedNorth = [...northKeys].sort((a, b) => HOLE_MAP.get(a).r - HOLE_MAP.get(b).r);
      const openGoalKey = sortedNorth[sortedNorth.length - 1]; // r = -5
      for (let i = 0; i < sortedNorth.length - 1; i += 1) {
        st.board[sortedNorth[i]] = 0;
      }
      // Place 10th marble at adjacent hole (q, r+1) in center
      const og = HOLE_MAP.get(openGoalKey);
      const adjKey = `${og.q},${og.r + 1}`;
      st.board[adjKey] = 0;
      // Place opponent pieces in south
      for (const sk of CORNER_ZONES.south) st.board[sk] = 1;
      st.turn = 0;
      winModel.deserialize(st);

      const action = chooseAction({
        gameId: 'chinese-checkers',
        model: winModel,
        state: winModel.getPublicStateFor(0),
        side: 0,
        difficulty,
        rng: createPRNG(55),
      });
      assert.deepEqual(action, { type: 'move', from: adjKey, to: openGoalKey });
      assert.equal(winModel.applyAction(action).ok, true);
      assert.equal(winModel.winner, 0);
    }
  });

  it('completes a multi-move bot-vs-bot smoke simulation across 4 players legally', () => {
    const model = new ChineseCheckersModel({ playerCount: 4 });
    const rng = createPRNG(144);
    for (let ply = 0; ply < 24 && model.winner === null; ply += 1) {
      const side = model.turn;
      const diff = side === 0 ? 'hard' : (side === 1 ? 'medium' : 'easy');
      const action = chooseAction({
        gameId: 'chinese-checkers',
        model,
        state: model.getPublicStateFor(side),
        side,
        difficulty: diff,
        rng,
      });
      assert.ok(action, `No CC move at ply ${ply}`);
      const res = model.applyAction(action);
      assert.equal(res.ok, true, `Illegal CC move at ply ${ply}: ${res.error}`);
    }
  });
});
