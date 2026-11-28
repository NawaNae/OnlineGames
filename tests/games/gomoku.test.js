import test from 'node:test';
import assert from 'node:assert/strict';
import { GomokuModel } from '../../src/games/gomoku/GomokuModel.js';

test('Gomoku initializes 15x15 empty board with Black to move', () => {
  const game = new GomokuModel();
  const s = game.getState();
  assert.equal(s.size, 15);
  assert.equal(s.board.length, 15);
  assert.equal(s.board[0].length, 15);
  assert.equal(s.turn, 0);
  assert.equal(s.winner, null);
  assert.equal(s.moveCount, 0);
});

test('Gomoku rejects occupied or out-of-bounds placements and detects horizontal 5-in-a-row', () => {
  const game = new GomokuModel();
  assert.equal(game.applyAction({ type: 'place', r: -1, c: 0 }).ok, false);
  assert.equal(game.applyAction({ type: 'place', r: 7, c: 7 }).ok, true); // B
  assert.equal(game.applyAction({ type: 'place', r: 7, c: 7 }).ok, false); // occupied

  // Build Black horizontal line (7,7)..(7,11) while White plays row 8
  assert.equal(game.applyAction({ type: 'place', r: 8, c: 7 }).ok, true); // W
  assert.equal(game.applyAction({ type: 'place', r: 7, c: 8 }).ok, true); // B
  assert.equal(game.applyAction({ type: 'place', r: 8, c: 8 }).ok, true); // W
  assert.equal(game.applyAction({ type: 'place', r: 7, c: 9 }).ok, true); // B
  assert.equal(game.applyAction({ type: 'place', r: 8, c: 9 }).ok, true); // W
  assert.equal(game.applyAction({ type: 'place', r: 7, c: 10 }).ok, true); // B
  assert.equal(game.applyAction({ type: 'place', r: 8, c: 10 }).ok, true); // W
  assert.equal(game.applyAction({ type: 'place', r: 7, c: 11 }).ok, true); // B wins!

  const s = game.getState();
  assert.equal(s.winner, 0);
  assert.equal(s.winningLine.length, 5);
  assert.equal(game.applyAction({ type: 'place', r: 0, c: 0 }).ok, false);
});

test('Gomoku detects diagonal 5-in-a-row and round-trips serialization', () => {
  const game = new GomokuModel();
  // White wins diagonally (2,2)..(6,6)
  const moves = [
    [0, 0], [2, 2],
    [0, 1], [3, 3],
    [0, 2], [4, 4],
    [0, 3], [5, 5],
    [1, 0], [6, 6],
  ];
  for (const [r, c] of moves) {
    assert.equal(game.applyAction({ type: 'place', r, c }).ok, true);
  }
  const s = game.getState();
  assert.equal(s.winner, 1);
  assert.equal(s.winningLine.length, 5);

  const restored = new GomokuModel();
  restored.deserialize(game.serialize());
  assert.deepEqual(restored.getState(), s);
});
