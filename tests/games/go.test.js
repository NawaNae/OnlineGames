import test from 'node:test';
import assert from 'node:assert/strict';
import { GoModel } from '../../src/games/go/GoModel.js';

test('Go captures surrounded stone and forbids suicide move', () => {
  const game = new GoModel({ size: 9 });
  // Surround (0,0) with Black stones at (0,1) and (1,0), with White stone at (0,0)
  assert.equal(game.applyAction({ type: 'place', r: 0, c: 1 }).ok, true); // B
  assert.equal(game.applyAction({ type: 'place', r: 0, c: 0 }).ok, true); // W at corner
  assert.equal(game.applyAction({ type: 'place', r: 1, c: 0 }).ok, true); // B captures W(0,0)

  const s = game.getState();
  assert.equal(s.board[0][0], null);
  assert.equal(s.captures[0], 1);

  // Now White trying to place at (0,0) is suicide -> rejected!
  const suicide = game.applyAction({ type: 'place', r: 0, c: 0 });
  assert.equal(suicide.ok, false);
});

test('Go enforces simple Ko rule and scores game after double pass', () => {
  const game = new GoModel({ size: 9 });
  // Setup Ko shape around (1,1) and (1,2)
  // Black: (0,1), (2,1), (1,0)  White: (0,2), (2,2), (1,3), (1,1)
  const moves = [
    [0, 1], [0, 2],
    [2, 1], [2, 2],
    [1, 0], [1, 3],
    [8, 8], [1, 1], // White places at (1,1)
    [1, 2],         // Black places at (1,2) -> captures White(1,1)!
  ];
  for (const [r, c] of moves) {
    assert.equal(game.applyAction({ type: 'place', r, c }).ok, true);
  }
  assert.equal(game.getState().board[1][1], null);

  // White immediately recapturing at (1,1) violates Ko -> rejected!
  const koViolation = game.applyAction({ type: 'place', r: 1, c: 1 });
  assert.equal(koViolation.ok, false);

  // Double pass ends game and computes area score + komi
  assert.equal(game.applyAction({ type: 'pass' }).ok, true);
  assert.equal(game.applyAction({ type: 'pass' }).ok, true);
  const end = game.getState();
  assert.notEqual(end.winner, null);
  assert.ok(end.score && typeof end.score.black === 'number' && typeof end.score.white === 'number');
});

test('Go defaults to standard 19x19 board size', () => {
  const game = new GoModel();
  assert.equal(game.getState().size, 19);
  assert.equal(game.getState().board.length, 19);
  assert.equal(game.getState().board[0].length, 19);
});

test('Go computes detailed territory breakdown and ownership map', () => {
  const game = new GoModel({ size: 9, komi: 6.5 });
  // Build a Black corner enclosure around (0,0) with (0,1) and (1,0),
  // and a White corner enclosure around (8,8) with (8,7) and (7,8)
  const moves = [
    [0, 1], [8, 7],
    [1, 0], [7, 8],
  ];
  for (const [r, c] of moves) {
    assert.equal(game.applyAction({ type: 'place', r, c }).ok, true);
  }

  // Mid-game territory analysis
  const analysis = game.getTerritoryAnalysis();
  assert.equal(analysis.blackStones, 2);
  assert.equal(analysis.blackTerritory, 1); // (0,0)
  assert.equal(analysis.whiteStones, 2);
  assert.equal(analysis.whiteTerritory, 1); // (8,8)
  assert.equal(analysis.neutral, 81 - 4 - 2); // remaining open center borders both B and W
  assert.equal(analysis.territoryMap[0][0], 0);
  assert.equal(analysis.territoryMap[8][8], 1);
  assert.equal(analysis.territoryMap[4][4], null);
  assert.equal(analysis.black, 3);
  assert.equal(analysis.white, 3 + 6.5);

  // Finish scoring persists the same detailed breakdown
  assert.equal(game.applyAction({ type: 'finish' }).ok, true);
  const end = game.getState();
  assert.equal(end.winner, 1);
  assert.equal(end.score.blackStones, 2);
  assert.equal(end.score.blackTerritory, 1);
  assert.equal(end.score.whiteStones, 2);
  assert.equal(end.score.whiteTerritory, 1);
  assert.equal(end.score.territoryMap[0][0], 0);
  assert.equal(end.score.territoryMap[8][8], 1);
});

test('Go supports early finish scoring action without double pass', () => {
  const game = new GoModel({ size: 9 });
  game.applyAction({ type: 'place', r: 4, c: 4 });
  const res = game.applyAction({ type: 'finish' });
  assert.equal(res.ok, true);
  const end = game.getState();
  assert.notEqual(end.winner, null);
  assert.ok(end.score && end.score.black > 0 && end.score.white > 0);
});
