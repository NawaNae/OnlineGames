import test from 'node:test';
import assert from 'node:assert/strict';
import { ReversiModel } from '../../src/games/reversi/ReversiModel.js';

test('Reversi initializes 8x8 center 4 discs with 4 legal Black opening moves', () => {
  const m = new ReversiModel();
  const s = m.getState();

  assert.equal(s.size, 8);
  assert.equal(s.turn, 0);
  assert.deepEqual(s.counts, [2, 2]);
  assert.equal(s.board[3][3], 1);
  assert.equal(s.board[3][4], 0);
  assert.equal(s.board[4][3], 0);
  assert.equal(s.board[4][4], 1);

  const coords = s.legalMoves.map((mv) => `${mv.r},${mv.c}`).sort();
  assert.deepEqual(coords, ['2,3', '3,2', '4,5', '5,4']);
});

test('Reversi flips bracketed opponent discs and rejects illegal placements', () => {
  const m = new ReversiModel();

  // Illegal move (no flank)
  assert.equal(m.applyAction({ type: 'place', r: 0, c: 0 }).ok, false);
  // Occupied cell
  assert.equal(m.applyAction({ type: 'place', r: 3, c: 3 }).ok, false);

  // Legal Black move at (2, 3) flips White at (3, 3)
  const r1 = m.applyAction({ type: 'place', r: 2, c: 3 });
  assert.equal(r1.ok, true);
  assert.equal(r1.flipped, 1);
  const s1 = m.getState();
  assert.equal(s1.board[2][3], 0);
  assert.equal(s1.board[3][3], 0);
  assert.deepEqual(s1.counts, [4, 1]);
  assert.equal(s1.turn, 1);

  // Legal White move at (2, 2) flips Black at (3, 3) diagonally
  const r2 = m.applyAction({ type: 'place', r: 2, c: 2 });
  assert.equal(r2.ok, true);
  assert.equal(m.getState().board[3][3], 1);
  assert.deepEqual(m.getState().counts, [3, 3]);
});

test('Reversi handles forced auto-pass and end-of-game winner detection + serialization', () => {
  const m = new ReversiModel();
  // Construct board where Black plays (0,2) flipping (0,1), leaving White with 0 legal moves while Black still has (0,4)
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  board[0][0] = 0;
  board[0][1] = 1;
  board[0][3] = 1;
  m.deserialize({
    board,
    turn: 0,
    winner: null,
    lastMove: null,
    lastFlipped: [],
    passedSide: null,
    moveCount: 3,
  });

  // Black plays (0,2) -> flips (0,1) -> row 0 is [B, B, B, W, null]
  // White has NO legal moves anywhere; Black CAN play (0,4) to flip (0,3)!
  const r1 = m.applyAction({ type: 'place', r: 0, c: 2 });
  assert.equal(r1.ok, true);
  assert.equal(m.getState().passedSide, 1);
  assert.equal(m.getState().turn, 0);
  assert.equal(m.getState().winner, null);

  // Black plays (0,4) -> flips (0,3) -> all remaining discs are Black -> game ends with Black winning!
  const r2 = m.applyAction({ type: 'place', r: 0, c: 4 });
  assert.equal(r2.ok, true);
  assert.equal(m.getState().winner, 0);
  assert.deepEqual(m.getState().counts, [5, 0]);

  // Round-trip serialization
  const snap = m.serialize();
  const m2 = new ReversiModel();
  m2.deserialize(snap);
  assert.deepEqual(m2.getState().counts, [5, 0]);
  assert.equal(m2.getState().winner, 0);
});
