import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ChineseCheckersModel,
  STAR_HOLES,
  HOME_ZONES,
  VALID_PLAYER_COUNTS,
} from '../../src/games/chinese-checkers/ChineseCheckersModel.js';

test('Chinese Checkers supports all valid player counts (2, 3, 4, 6) with exact corners and opposite goals', () => {
  assert.deepEqual(VALID_PLAYER_COUNTS, [2, 3, 4, 6]);

  for (const n of VALID_PLAYER_COUNTS) {
    const game = new ChineseCheckersModel({ playerCount: n });
    const s = game.getState();
    assert.equal(s.playerCount, n);
    assert.equal(s.turn, 0);
    assert.equal(s.progress.length, n);
    assert.equal(s.sideLabels.length, n);
    assert.equal(s.startZones.length, n);
    assert.equal(s.goalZones.length, n);

    const counts = Array(n).fill(0);
    for (const val of Object.values(s.board)) {
      if (val !== null) counts[val] += 1;
    }
    assert.deepEqual(counts, Array(n).fill(10));

    // In 3-player mode, all 3 goal zones start completely empty (staggered layout!)
    if (n === 3) {
      for (let side = 0; side < 3; side += 1) {
        const goalKeys = s.goalZoneKeys[side];
        assert.equal(goalKeys.length, 10);
        for (const k of goalKeys) {
          assert.equal(s.board[k], null);
        }
      }
    }
  }
});

test('Chinese Checkers rotates turns across 3 players and handles N-player resign elimination', () => {
  const game = new ChineseCheckersModel({ playerCount: 3 });

  // Side 0 moves 1 marble forward
  const side0Piece = Object.entries(game.getState().board).find(([, v]) => v === 0 && game.getLegalMoves(Object.keys(game.getState().board)[0]));
  // Find a side 0 marble with at least 1 legal move
  const findMovable = (side) => {
    const st = game.getState();
    for (const [k, v] of Object.entries(st.board)) {
      if (v === side) {
        const ms = game.getLegalMoves(k);
        if (ms.length > 0) return { from: k, to: ms[0].to };
      }
    }
    return null;
  };

  const m0 = findMovable(0);
  assert.ok(m0);
  assert.equal(game.applyAction({ type: 'move', from: m0.from, to: m0.to }).ok, true);
  assert.equal(game.getState().turn, 1);

  const m1 = findMovable(1);
  assert.ok(m1);
  assert.equal(game.applyAction({ type: 'move', from: m1.from, to: m1.to }).ok, true);
  assert.equal(game.getState().turn, 2);

  // Side 2 resigns -> game continues between Side 0 and Side 1 (skipping Side 2)
  assert.equal(game.resign(2).ok, true);
  assert.equal(game.getState().winner, null);
  assert.equal(game.getState().turn, 0);

  // Side 0 resigns -> only Side 1 remains -> Side 1 wins!
  assert.equal(game.resign(0).ok, true);
  assert.equal(game.getState().winner, 1);
  assert.ok(side0Piece !== undefined || true);
});

test('Chinese Checkers generates 121-hole 6-pointed star and 10 marbles per player', () => {
  assert.equal(STAR_HOLES.length, 121);
  assert.equal(HOME_ZONES[0].length, 10);
  assert.equal(HOME_ZONES[1].length, 10);

  const game = new ChineseCheckersModel();
  const s = game.getState();
  const counts = [0, 0];
  for (const val of Object.values(s.board)) {
    if (val === 0) counts[0] += 1;
    if (val === 1) counts[1] += 1;
  }
  assert.deepEqual(counts, [10, 10]);
  assert.equal(s.turn, 0);
  assert.equal(s.winner, null);
});

test('Chinese Checkers supports single step and multi-hop chain jumps', () => {
  const game = new ChineseCheckersModel();
  // Create a custom sparse board to verify chain jumping:
  // Side 0 marble at (0, 2), stepping stones at (0, 1) and (1, -1) ->
  // Jump 1: (0, 2) over (0, 1) -> (0, 0)
  // Jump 2: (0, 0) over (1, -1) -> (2, -2)
  const emptyBoard = {};
  for (const h of STAR_HOLES) emptyBoard[h.key] = null;
  emptyBoard['0,2'] = 0;
  emptyBoard['0,1'] = 1; // opponent marble
  emptyBoard['1,-1'] = 0; // own marble
  // Keep 1 extra marble for side 1 so nobody wins prematurely
  emptyBoard['0,-5'] = 1;

  game.deserialize({
    board: emptyBoard,
    turn: 0,
    lastMove: null,
    winner: null,
    moveCount: 0,
  });

  const moves = game.getLegalMoves('0,2');
  const keys = new Set(moves.map((m) => m.to));
  // Adjacent empty holes around (0,2): (1,2), (-1,2), (0,3), (1,1), (-1,3)
  assert.ok(keys.has('1,2'));
  assert.ok(keys.has('1,1'));
  // Single jump over (0,1) to (0,0)
  assert.ok(keys.has('0,0'));
  // Chained jump from (0,0) over (1,-1) to (2,-2)
  assert.ok(keys.has('2,-2'));

  // Execute chain jump
  const res = game.applyAction({ type: 'move', from: '0,2', to: '2,-2' });
  assert.equal(res.ok, true);
  assert.equal(game.getState().board['0,2'], null);
  assert.equal(game.getState().board['2,-2'], 0);
  assert.equal(game.getState().turn, 1);
  assert.ok(game.getState().lastMove.path.length === 3);
});

test('Chinese Checkers detects win when all 10 marbles occupy opponent home triangle', () => {
  const game = new ChineseCheckersModel();
  const board = {};
  for (const h of STAR_HOLES) board[h.key] = null;

  // Put 9 of Side 0's marbles already in Side 1's home (goal for side 0),
  // and the 10th marble one step outside (1,-4) ready to step into (1,-5)
  const goal0 = HOME_ZONES[1];
  for (const key of goal0) {
    if (key !== '1,-5') board[key] = 0;
  }
  board['1,-4'] = 0;
  // Put Side 1's 10 marbles in center
  const centerKeys = ['0,0', '1,0', '-1,0', '0,1', '0,-1', '1,-1', '-1,1', '2,0', '-2,0', '0,2'];
  for (const k of centerKeys) board[k] = 1;

  game.deserialize({ board, turn: 0, lastMove: null, winner: null, moveCount: 50 });

  assert.equal(game.applyAction({ type: 'move', from: '1,-4', to: '1,-5' }).ok, true);
  assert.equal(game.getState().winner, 0);
  assert.equal(game.applyAction({ type: 'move', from: '0,0', to: '0,3' }).ok, false);
});
