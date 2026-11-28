import test from 'node:test';
import assert from 'node:assert/strict';
import { JunqiModel } from '../../src/games/junqi/JunqiModel.js';

test('Junqi initializes 5x12 legal formations with 25 pieces per side and fog-of-war masking', () => {
  const game = new JunqiModel({ seed: 7 });
  const full = game.getState();
  assert.equal(full.phase, 'setup');
  assert.equal(full.board.length, 12);
  assert.equal(full.board[0].length, 5);

  const p0Pieces = full.board.flat().filter((p) => p && p.side === 0);
  const p1Pieces = full.board.flat().filter((p) => p && p.side === 1);
  assert.equal(p0Pieces.length, 25);
  assert.equal(p1Pieces.length, 25);

  // Fog-of-war for side 0 hides side 1's piece identities
  const pub0 = game.getPublicStateFor(0);
  const hiddenEnemies = pub0.board.flat().filter((p) => p && p.side === 1);
  assert.ok(hiddenEnemies.every((p) => p.hidden === true && p.type === 'HIDDEN'));
});

test('Junqi transitions from setup to playing when both sides ready, and enforces camps, bombs, mines, engineer, flag win', () => {
  const game = new JunqiModel({ seed: 10 });
  assert.equal(game.applyAction({ type: 'ready', side: 0 }).ok, true);
  assert.equal(game.getState().phase, 'setup');
  assert.equal(game.applyAction({ type: 'ready', side: 1 }).ok, true);
  assert.equal(game.getState().phase, 'playing');

  // Custom combat scenario
  const board = Array.from({ length: 12 }, () => Array(5).fill(null));
  // Side 0 Engineer on railway (6,0); Side 1 Mine on (5,0); Side 1 Flag at HQ (0,1); Side 0 Commander at (1,1)
  // Camp at (2,1) holds Side 1 Division (rank 38) -> cannot be attacked!
  board[6][0] = { side: 0, type: 'ENGINEER', rank: 32 };
  board[5][0] = { side: 1, type: 'MINE', rank: 99 };
  board[2][1] = { side: 1, type: 'DIVISION', rank: 38 }; // camp!
  board[3][1] = { side: 0, type: 'COMMANDER', rank: 40 };
  board[1][1] = { side: 0, type: 'BOMB', rank: 98 };
  board[0][1] = { side: 1, type: 'FLAG', rank: 0 };

  game.deserialize({
    board,
    phase: 'playing',
    ready: [true, true],
    turn: 0,
    winner: null,
    lastMove: null,
    flagRevealed: [false, false],
    seed: 10,
  });

  // Side 0 Commander at (3,1) CANNOT attack Side 1 piece inside camp (2,1)
  const cmdMoves = game.getLegalMoves({ r: 3, c: 1 });
  assert.ok(!cmdMoves.some((m) => m.r === 2 && m.c === 1));

  // Side 0 Engineer at (6,0) defuses Side 1 Mine at (5,0) and occupies (5,0)
  const defuse = game.applyAction({ type: 'move', from: { r: 6, c: 0 }, to: { r: 5, c: 0 } });
  assert.equal(defuse.ok, true);
  assert.equal(game.getState().board[5][0].type, 'ENGINEER');

  // Switch back to side 0 and capture Flag at (0,1) -> Side 0 wins!
  const s = game.serialize();
  s.turn = 0;
  game.deserialize(s);
  const captureFlag = game.applyAction({ type: 'move', from: { r: 1, c: 1 }, to: { r: 0, c: 1 } });
  assert.equal(captureFlag.ok, true);
  assert.equal(game.getState().winner, 0);
});
