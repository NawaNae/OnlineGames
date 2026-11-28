import test from 'node:test';
import assert from 'node:assert/strict';
import { ChessModel } from '../../src/games/chess/ChessModel.js';

test('Chess initializes 8x8 standard position and executes Fool’s Mate checkmate', () => {
  const game = new ChessModel();
  assert.equal(game.getState().turn, 0); // White

  // 1. f3 e5 2. g4 Qh4#
  assert.equal(game.applyAction({ type: 'move', from: { r: 6, c: 5 }, to: { r: 5, c: 5 } }).ok, true);
  assert.equal(game.applyAction({ type: 'move', from: { r: 1, c: 4 }, to: { r: 3, c: 4 } }).ok, true);
  assert.equal(game.applyAction({ type: 'move', from: { r: 6, c: 6 }, to: { r: 4, c: 6 } }).ok, true);
  assert.equal(game.applyAction({ type: 'move', from: { r: 0, c: 3 }, to: { r: 4, c: 7 } }).ok, true);

  const s = game.getState();
  assert.equal(s.winner, 1); // Black wins by checkmate
  assert.equal(s.status, 'checkmate');
});

test('Chess supports En Passant, Castling, and Pawn Promotion', () => {
  // En Passant test
  const g1 = new ChessModel();
  g1.applyAction({ type: 'move', from: { r: 6, c: 4 }, to: { r: 4, c: 4 } }); // e4
  g1.applyAction({ type: 'move', from: { r: 1, c: 0 }, to: { r: 2, c: 0 } }); // a6
  g1.applyAction({ type: 'move', from: { r: 4, c: 4 }, to: { r: 3, c: 4 } }); // e5
  g1.applyAction({ type: 'move', from: { r: 1, c: 3 }, to: { r: 3, c: 3 } }); // d5
  const ep = g1.applyAction({ type: 'move', from: { r: 3, c: 4 }, to: { r: 2, c: 3 } }); // exd6 e.p.
  assert.equal(ep.ok, true);
  assert.equal(g1.getState().board[3][3], null); // captured pawn removed

  // Castling & Promotion test
  const g2 = new ChessModel();
  const board = Array.from({ length: 8 }, () => Array(8).fill(null));
  board[7][4] = { side: 0, type: 'K' };
  board[7][7] = { side: 0, type: 'R' };
  board[1][0] = { side: 0, type: 'P' };
  board[0][4] = { side: 1, type: 'K' };
  g2.deserialize({
    board,
    turn: 0,
    castling: { wK: true, wQ: false, bK: false, bQ: false },
    enPassant: null,
    winner: null,
    status: 'playing',
    lastMove: null,
  });

  // Kingside castling e1 -> g1
  assert.equal(g2.applyAction({ type: 'move', from: { r: 7, c: 4 }, to: { r: 7, c: 6 } }).ok, true);
  assert.equal(g2.getState().board[7][6].type, 'K');
  assert.equal(g2.getState().board[7][5].type, 'R');

  // Black moves king, then White promotes pawn on a7 -> a8 to Queen
  g2.applyAction({ type: 'move', from: { r: 0, c: 4 }, to: { r: 0, c: 3 } });
  assert.equal(g2.applyAction({ type: 'move', from: { r: 1, c: 0 }, to: { r: 0, c: 0 }, promotion: 'Q' }).ok, true);
  assert.equal(g2.getState().board[0][0].type, 'Q');
});
