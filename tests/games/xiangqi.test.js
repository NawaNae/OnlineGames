import test from 'node:test';
import assert from 'node:assert/strict';
import { XiangqiModel } from '../../src/games/xiangqi/XiangqiModel.js';

test('Xiangqi initializes standard 9x10 board with 32 pieces and Red to move', () => {
  const game = new XiangqiModel();
  const s = game.getState();
  assert.equal(s.turn, 0);
  assert.equal(s.board.length, 10);
  assert.equal(s.board[0].length, 9);
  const count = s.board.flat().filter(Boolean).length;
  assert.equal(count, 32);
  assert.equal(s.board[9][4].type, 'K');
  assert.equal(s.board[0][4].type, 'K');
});

test('Xiangqi enforces horse leg blocking and cannon jumping capture', () => {
  const game = new XiangqiModel();
  // Red horse at (9,1) can jump to (7,2) or (7,0), not (8,3) because (9,2) is blocked? Wait: (9,2) is Elephant, so moving right-up (8,3) is blocked by leg (9,2).
  const horseMoves = game.getLegalMoves({ r: 9, c: 1 });
  assert.ok(horseMoves.some((m) => m.r === 7 && m.c === 2));
  assert.ok(!horseMoves.some((m) => m.r === 8 && m.c === 3));

  // Red cannon at (7,1) cannot capture Black cannon at (2,1) with 0 screens,
  // CAN capture Black horse at (0,1) using Black cannon at (2,1) as 1 screen!
  const cannonMoves = game.getLegalMoves({ r: 7, c: 1 });
  assert.ok(!cannonMoves.some((m) => m.r === 2 && m.c === 1));
  assert.ok(cannonMoves.some((m) => m.r === 0 && m.c === 1));

  const res = game.applyAction({ type: 'move', from: { r: 7, c: 1 }, to: { r: 0, c: 1 } });
  assert.equal(res.ok, true);
  assert.equal(game.getState().turn, 1);
});

test('Xiangqi forbids Flying General (王不見王) and detects checkmate', () => {
  const game = new XiangqiModel();
  // Build minimal custom position: Black King at (0,4), Red King at (9,4), Red Chariot at (5,4) blocking them
  const empty = Array.from({ length: 10 }, () => Array(9).fill(null));
  empty[0][4] = { side: 1, type: 'K' };
  empty[9][4] = { side: 0, type: 'K' };
  empty[5][4] = { side: 0, type: 'R' };
  game.deserialize({ board: empty, turn: 0, winner: null, lastMove: null, moveCount: 0 });

  // Red Chariot cannot leave column 4 because that exposes Flying General
  const moves = game.getLegalMoves({ r: 5, c: 4 });
  assert.ok(moves.every((m) => m.c === 4));

  // Checkmate test: Black King at (0,4), Red Chariots at (0,0) and (1,1) -> move (1,1) to (1,8) or (0,0) to (0,3)
  const cm = Array.from({ length: 10 }, () => Array(9).fill(null));
  cm[0][4] = { side: 1, type: 'K' };
  cm[9][3] = { side: 0, type: 'K' };
  cm[1][0] = { side: 0, type: 'R' };
  cm[2][1] = { side: 0, type: 'R' };
  game.deserialize({ board: cm, turn: 0, winner: null, lastMove: null, moveCount: 0 });
  // Move (2,1) -> (0,1) delivers checkmate because (1,0) cuts off row 1
  const r = game.applyAction({ type: 'move', from: { r: 2, c: 1 }, to: { r: 0, c: 1 } });
  assert.equal(r.ok, true);
  assert.equal(game.getState().winner, 0);
});
