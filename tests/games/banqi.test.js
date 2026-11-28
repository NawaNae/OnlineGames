import test from 'node:test';
import assert from 'node:assert/strict';
import { BanqiModel } from '../../src/games/banqi/BanqiModel.js';

function emptyBoard() {
  return Array.from({ length: 4 }, () => Array(8).fill(null));
}

test('Banqi defaults to classic rules and initializes 4x8 board deterministically by seed', () => {
  const g1 = new BanqiModel({ seed: 42 });
  const g2 = new BanqiModel({ seed: 42 });
  assert.deepEqual(g1.serialize(), g2.serialize());

  const s = g1.getState();
  assert.equal(s.board.length, 4);
  assert.equal(s.board[0].length, 8);
  assert.ok(s.board.flat().every((p) => p && !p.revealed));
  assert.deepEqual(s.sideColors, [null, null]);
  assert.equal(s.options.enableRookCharge, false);
  assert.equal(s.options.enableHorseDiag, false);
  assert.equal(s.options.horseDiagIgnoreRank, false);
  assert.equal(s.options.enableCavalry, false);
  assert.equal(s.options.enableChainCapture, false);

  const res = g1.applyAction({ type: 'flip', at: { r: 0, c: 0 } });
  assert.equal(res.ok, true);
  const after = g1.getState();
  assert.equal(after.board[0][0].revealed, true);
  assert.equal(after.sideColors[0], after.board[0][0].color);
  assert.equal(after.sideColors[1], after.board[0][0].color === 'red' ? 'black' : 'red');
  assert.equal(after.turn, 1);
});

test('Banqi classic enforces Soldier beats General, General cannot beat Soldier, and Cannon jumps 1 piece', () => {
  const game = new BanqiModel({ seed: 1 });
  const board = emptyBoard();
  board[0][0] = { color: 'red', type: 'P', rank: 1, revealed: true };
  board[0][1] = { color: 'black', type: 'K', rank: 7, revealed: true };
  board[2][0] = { color: 'red', type: 'C', rank: 2, revealed: true };
  board[2][1] = { color: 'black', type: 'P', rank: 1, revealed: false };
  board[2][3] = { color: 'black', type: 'R', rank: 4, revealed: true };

  game.deserialize({ board, sideColors: ['red', 'black'], turn: 0, winner: null, lastMove: null, seed: 1 });

  assert.ok(game.getLegalMoves({ r: 0, c: 0 }).some((m) => m.r === 0 && m.c === 1));

  const cMoves = game.getLegalMoves({ r: 2, c: 0 });
  assert.ok(!cMoves.some((m) => m.r === 2 && m.c === 1));
  assert.ok(cMoves.some((m) => m.r === 2 && m.c === 3));

  game.deserialize({ board, sideColors: ['red', 'black'], turn: 1, winner: null, lastMove: null, seed: 1 });
  assert.ok(!game.getLegalMoves({ r: 0, c: 1 }).some((m) => m.r === 0 && m.c === 0));
});

test('Banqi Rook Charge option allows unobstructed straight capture with toggleable ignore-rank', () => {
  const game = new BanqiModel({ seed: 1, enableRookCharge: true, rookChargeIgnoreRank: true });
  const board = emptyBoard();
  board[1][1] = { color: 'red', type: 'R', rank: 4, revealed: true };
  board[1][5] = { color: 'black', type: 'P', rank: 1, revealed: true };
  board[3][1] = { color: 'black', type: 'K', rank: 7, revealed: true };
  board[1][6] = { color: 'black', type: 'C', rank: 2, revealed: true };

  game.deserialize({
    board,
    sideColors: ['red', 'black'],
    turn: 0,
    winner: null,
    lastMove: null,
    captured: { red: [], black: [] },
    options: { enableRookCharge: true, rookChargeIgnoreRank: true },
    seed: 1,
  });

  const moves = game.getLegalMoves({ r: 1, c: 1 });
  assert.ok(moves.some((m) => m.r === 1 && m.c === 2));
  assert.ok(!moves.some((m) => m.r === 1 && m.c === 3));
  assert.ok(moves.some((m) => m.r === 1 && m.c === 5 && m.special === 'charge'));
  assert.ok(moves.some((m) => m.r === 3 && m.c === 1 && m.special === 'charge'));
  assert.ok(!moves.some((m) => m.r === 1 && m.c === 6));

  // Rank-limited Rook Charge
  game.deserialize({
    ...game.serialize(),
    options: { enableRookCharge: true, rookChargeIgnoreRank: false },
  });
  const rankMoves = game.getLegalMoves({ r: 1, c: 1 });
  assert.ok(rankMoves.some((m) => m.r === 1 && m.c === 5));
  assert.ok(!rankMoves.some((m) => m.r === 3 && m.c === 1));

  // Rook Charge disabled
  game.deserialize({
    ...game.serialize(),
    options: { enableRookCharge: false, rookChargeIgnoreRank: true },
  });
  assert.ok(!game.getLegalMoves({ r: 1, c: 1 }).some((m) => m.r === 1 && m.c === 5));
});

test('Banqi Horse Diagonal option supports both rank-limited and cross-rank diagonal captures', () => {
  const game = new BanqiModel({ seed: 2, enableHorseDiag: true, horseDiagIgnoreRank: false });
  const board = emptyBoard();
  board[1][2] = { color: 'red', type: 'N', rank: 3, revealed: true };
  board[0][1] = { color: 'black', type: 'C', rank: 2, revealed: true };
  board[0][3] = { color: 'black', type: 'N', rank: 3, revealed: true };
  board[2][1] = { color: 'black', type: 'K', rank: 7, revealed: true }; // > Horse

  game.deserialize({
    board,
    sideColors: ['red', 'black'],
    turn: 0,
    winner: null,
    lastMove: null,
    captured: { red: [], black: [] },
    options: { enableHorseDiag: true, horseDiagIgnoreRank: false },
    seed: 2,
  });

  // Rank-limited: captures C and N, NOT K, NOT empty diagonal (2,3)
  const rankMoves = game.getLegalMoves({ r: 1, c: 2 });
  assert.ok(rankMoves.some((m) => m.r === 0 && m.c === 1 && m.special === 'diagonal'));
  assert.ok(rankMoves.some((m) => m.r === 0 && m.c === 3 && m.special === 'diagonal'));
  assert.ok(!rankMoves.some((m) => m.r === 2 && m.c === 1));
  assert.ok(!rankMoves.some((m) => m.r === 2 && m.c === 3));

  // Cross-rank enabled: Horse CAN diagonally capture General (> Horse)
  game.deserialize({
    ...game.serialize(),
    options: { enableHorseDiag: true, horseDiagIgnoreRank: true },
  });
  const crossMoves = game.getLegalMoves({ r: 1, c: 2 });
  assert.ok(crossMoves.some((m) => m.r === 2 && m.c === 1 && m.special === 'diagonal'));
  assert.ok(!crossMoves.some((m) => m.r === 2 && m.c === 3));

  // Orthogonal capture still obeys normal rank (cannot orthogonally eat K!)
  board[1][3] = { color: 'black', type: 'K', rank: 7, revealed: true };
  game.deserialize({ ...game.serialize(), board });
  assert.ok(!game.getLegalMoves({ r: 1, c: 2 }).some((m) => m.r === 1 && m.c === 3));
});

test('Banqi Cavalry option allows Soldier + Horse combine and enforces Rook beats Cavalry', () => {
  const game = new BanqiModel({ seed: 10, enableCavalry: true });
  const board = emptyBoard();
  board[1][1] = { color: 'red', type: 'P', rank: 1, revealed: true };
  board[1][2] = { color: 'red', type: 'N', rank: 3, revealed: true };
  board[3][7] = { color: 'black', type: 'K', rank: 7, revealed: true };

  game.deserialize({
    board,
    sideColors: ['red', 'black'],
    turn: 0,
    winner: null,
    lastMove: null,
    captured: { red: [], black: [] },
    options: { enableCavalry: true },
    seed: 10,
  });

  assert.ok(game.getLegalMoves({ r: 1, c: 1 }).some((m) => m.r === 1 && m.c === 2 && m.combine));
  assert.equal(game.applyAction({ type: 'move', from: { r: 1, c: 1 }, to: { r: 1, c: 2 } }).ok, true);
  assert.equal(game.getState().board[1][2].type, 'V');
  assert.equal(game.getState().board[1][2].rank, 8);
  assert.equal(game.getState().lastMove.type, 'combine');

  // Verify Cavalry > General, Rook beats Cavalry, Cavalry cannot beat Rook
  const board2 = emptyBoard();
  board2[1][1] = { color: 'red', type: 'V', rank: 8, revealed: true };
  board2[1][2] = { color: 'black', type: 'K', rank: 7, revealed: true };
  board2[2][1] = { color: 'black', type: 'R', rank: 4, revealed: true };
  game.deserialize({ ...game.serialize(), board: board2, turn: 0 });
  const vMoves = game.getLegalMoves({ r: 1, c: 1 });
  assert.ok(vMoves.some((m) => m.r === 1 && m.c === 2));
  assert.ok(!vMoves.some((m) => m.r === 2 && m.c === 1));

  game.deserialize({ ...game.serialize(), board: board2, turn: 1 });
  assert.ok(game.getLegalMoves({ r: 2, c: 1 }).some((m) => m.r === 1 && m.c === 1));
  assert.ok(!game.getLegalMoves({ r: 1, c: 2 }).some((m) => m.r === 1 && m.c === 1));
});

test('Banqi Chain Capture option lets capturing piece keep eating or end chain voluntarily', () => {
  const game = new BanqiModel({ seed: 20, enableChainCapture: true });
  const board = emptyBoard();
  board[1][1] = { color: 'red', type: 'E', rank: 5, revealed: true };
  board[1][2] = { color: 'black', type: 'P', rank: 1, revealed: true };
  board[1][3] = { color: 'black', type: 'N', rank: 3, revealed: true };
  board[0][3] = { color: 'black', type: 'R', rank: 4, revealed: true };
  board[3][7] = { color: 'black', type: 'K', rank: 7, revealed: true };
  board[3][0] = { color: 'red', type: 'P', rank: 1, revealed: false };

  game.deserialize({
    board,
    sideColors: ['red', 'black'],
    turn: 0,
    winner: null,
    lastMove: null,
    captured: { red: [], black: [] },
    options: { enableChainCapture: true },
    seed: 20,
  });

  // First capture: (1,1) -> (1,2) eats black P; next to (1,2) is black N at (1,3) -> enters chain!
  assert.equal(game.applyAction({ type: 'move', from: { r: 1, c: 1 }, to: { r: 1, c: 2 } }).ok, true);
  let st = game.getState();
  assert.equal(st.turn, 0);
  assert.deepEqual(st.chainPos, { r: 1, c: 2 });

  // During chain: cannot flip, cannot move to empty square (2,2), CAN capture (1,3)
  assert.equal(game.applyAction({ type: 'flip', at: { r: 3, c: 0 } }).ok, false);
  const chainMoves = game.getLegalMoves({ r: 1, c: 2 });
  assert.ok(chainMoves.some((m) => m.r === 1 && m.c === 3));
  assert.ok(!chainMoves.some((m) => m.r === 2 && m.c === 2));

  // Second capture in chain: (1,2) -> (1,3) eats black N; now black R at (0,3) is available
  assert.equal(game.applyAction({ type: 'move', from: { r: 1, c: 2 }, to: { r: 1, c: 3 } }).ok, true);
  st = game.getState();
  assert.equal(st.turn, 0);
  assert.deepEqual(st.chainPos, { r: 1, c: 3 });

  // Voluntarily end chain -> turn passes to Black (1)
  assert.equal(game.applyAction({ type: 'endChain' }).ok, true);
  st = game.getState();
  assert.equal(st.chainPos, null);
  assert.equal(st.turn, 1);
});
