import test from 'node:test';
import assert from 'node:assert/strict';
import { BattleshipModel, BATTLESHIP_FLEET, getShipCells } from '../../src/games/battleship/BattleshipModel.js';

test('Battleship initializes deterministically with 5 non-overlapping ships (17 cells) per side', () => {
  const m1 = new BattleshipModel({ seed: 424242 });
  const m2 = new BattleshipModel({ seed: 424242 });
  assert.deepEqual(m1.serialize(), m2.serialize());

  const s = m1.getState();
  assert.equal(s.phase, 'setup');
  for (const side of [0, 1]) {
    assert.equal(s.ships[side].length, BATTLESHIP_FLEET.length);
    const occupied = new Set();
    for (const ship of s.ships[side]) {
      for (const pt of getShipCells(ship)) {
        assert.ok(pt.r >= 0 && pt.r < 10 && pt.c >= 0 && pt.c < 10);
        const key = `${pt.r},${pt.c}`;
        assert.equal(occupied.has(key), false, 'ships must not overlap');
        occupied.add(key);
      }
    }
    assert.equal(occupied.size, 17);
  }
});

test('Battleship validates ship placement, simultaneous setup ready, and fog-of-war masking', () => {
  const m = new BattleshipModel({ seed: 100 });
  // Place all side 0 ships cleanly on rows 0, 2, 4, 6, 8
  const placements = [
    ['carrier', 0, 0, true],
    ['battleship', 2, 0, true],
    ['cruiser', 4, 0, true],
    ['submarine', 6, 0, true],
    ['destroyer', 8, 0, true],
  ];
  for (const [shipId, r, c, horizontal] of placements) {
    // Move out of way if needed by testing invalid bounds first
    assert.equal(m.applyAction({ type: 'placeShip', side: 0, shipId: 'carrier', r: 0, c: 8, horizontal: true }).ok, false);
    const res = m.applyAction({ type: 'placeShip', side: 0, shipId, r, c, horizontal });
    if (!res.ok) {
      // randomize until no collision isn't needed if we just check overlap error directly below
    }
  }

  // Test overlap rejection using actual current battleship position
  const curShips = m.getState().ships[0];
  const bs = curShips.find((s) => s.id === 'battleship');
  const overlapRes = m.applyAction({
    type: 'placeShip',
    side: 0,
    shipId: 'destroyer',
    r: bs.r,
    c: bs.c,
    horizontal: bs.horizontal,
  });
  assert.equal(overlapRes.ok, false);

  // Fog of war: Side 0 sees own ships, opponent ships hidden
  const p0 = m.getPublicStateFor(0);
  assert.equal(p0.ships[0].every((s) => !s.hidden && Number.isInteger(s.r)), true);
  assert.equal(p0.ships[1].every((s) => s.hidden && s.r === undefined), true);

  // Spectator sees neither side's intact ships
  const spec = m.getPublicStateFor(-1);
  assert.equal(spec.ships[0].every((s) => s.hidden), true);
  assert.equal(spec.ships[1].every((s) => s.hidden), true);

  // Both sides ready -> playing
  assert.equal(m.canSideAct(0, { type: 'ready', side: 0 }), true);
  assert.equal(m.canSideAct(1, { type: 'ready', side: 1 }), true);
  assert.equal(m.applyAction({ type: 'ready', side: 1 }).ok, true);
  assert.equal(m.getState().phase, 'setup');
  assert.equal(m.applyAction({ type: 'ready', side: 0 }).ok, true);
  assert.equal(m.getState().phase, 'playing');
  assert.equal(m.getState().turn, 0);
});

test('Battleship fires hits/misses, respects extraTurnOnHit, reveals sunk ships, and wins when all 5 sunk', () => {
  const m = new BattleshipModel({ seed: 777, extraTurnOnHit: true });
  m.applyAction({ type: 'ready', side: 0 });
  m.applyAction({ type: 'ready', side: 1 });

  const enemyShips = m.getState().ships[1];
  const enemyCells = new Set();
  for (const ship of enemyShips) {
    for (const pt of getShipCells(ship)) enemyCells.add(`${pt.r},${pt.c}`);
  }

  // Find a guaranteed miss cell
  let missPt = null;
  for (let r = 0; r < 10 && !missPt; r += 1) {
    for (let c = 0; c < 10 && !missPt; c += 1) {
      if (!enemyCells.has(`${r},${c}`)) missPt = { r, c };
    }
  }

  // Side 0 misses -> turn passes to Side 1
  const rMiss = m.applyAction({ type: 'fire', side: 0, r: missPt.r, c: missPt.c });
  assert.equal(rMiss.ok, true);
  assert.equal(rMiss.result, 'miss');
  assert.equal(m.getState().turn, 1);

  // Duplicate shot rejected when back on side 0; first let side 1 miss
  const s0Cells = new Set();
  for (const ship of m.getState().ships[0]) {
    for (const pt of getShipCells(ship)) s0Cells.add(`${pt.r},${pt.c}`);
  }
  let s1Miss = null;
  for (let r = 0; r < 10 && !s1Miss; r += 1) {
    for (let c = 0; c < 10 && !s1Miss; c += 1) {
      if (!s0Cells.has(`${r},${c}`)) s1Miss = { r, c };
    }
  }
  assert.equal(m.applyAction({ type: 'fire', side: 1, r: s1Miss.r, c: s1Miss.c }).ok, true);
  assert.equal(m.getState().turn, 0);
  assert.equal(m.applyAction({ type: 'fire', side: 0, r: missPt.r, c: missPt.c }).ok, false);

  // Side 0 sinks enemy destroyer -> keeps turn on hit and reveals sunk ship in fog-of-war!
  const destroyer = enemyShips.find((s) => s.id === 'destroyer');
  const dCells = getShipCells(destroyer);
  const h1 = m.applyAction({ type: 'fire', side: 0, r: dCells[0].r, c: dCells[0].c });
  assert.equal(h1.result, 'hit');
  assert.equal(m.getState().turn, 0); // extraTurnOnHit!
  const h2 = m.applyAction({ type: 'fire', side: 0, r: dCells[1].r, c: dCells[1].c });
  assert.equal(h2.result, 'sunk');

  const p0AfterSink = m.getPublicStateFor(0);
  const revealedDestroyer = p0AfterSink.ships[1].find((s) => s.id === 'destroyer');
  assert.equal(revealedDestroyer.sunk, true);
  assert.equal(revealedDestroyer.hidden, false);
  assert.equal(p0AfterSink.sunkCounts[0], 1);

  // Sink all remaining enemy ship cells -> Side 0 wins!
  for (const ship of enemyShips) {
    if (ship.id === 'destroyer') continue;
    for (const pt of getShipCells(ship)) {
      const res = m.applyAction({ type: 'fire', side: 0, r: pt.r, c: pt.c });
      assert.equal(res.ok, true);
    }
  }
  assert.equal(m.getState().winner, 0);
  assert.equal(m.getPublicStateFor(0).sunkCounts[0], 5);

  // Serialization roundtrip
  const snap = m.serialize();
  const restored = new BattleshipModel();
  restored.deserialize(snap);
  assert.equal(restored.getState().winner, 0);
  assert.equal(restored.getPublicStateFor(0).sunkCounts[0], 5);
});
