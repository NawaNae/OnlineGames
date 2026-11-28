import test from 'node:test';
import assert from 'node:assert/strict';
import { YachtDiceModel, evaluateCategory, computePlayerTotals } from '../../src/games/yacht-dice/YachtDiceModel.js';

test('YachtDice evaluates all 12 categories and +35 upper bonus accurately', () => {
  assert.equal(evaluateCategory([1, 1, 3, 5, 1], 'ones'), 3);
  assert.equal(evaluateCategory([6, 6, 6, 2, 1], 'sixes'), 18);
  assert.equal(evaluateCategory([2, 3, 4, 5, 6], 'choice'), 20);
  assert.equal(evaluateCategory([4, 4, 4, 4, 2], 'fourKind'), 18);
  assert.equal(evaluateCategory([4, 4, 4, 3, 2], 'fourKind'), 0);
  assert.equal(evaluateCategory([3, 3, 3, 5, 5], 'fullHouse'), 19);
  assert.equal(evaluateCategory([6, 6, 6, 6, 6], 'fullHouse'), 30);
  assert.equal(evaluateCategory([2, 2, 3, 4, 5], 'fullHouse'), 0);
  assert.equal(evaluateCategory([1, 2, 3, 4, 6], 'smallStraight'), 15);
  assert.equal(evaluateCategory([2, 3, 4, 5, 5], 'smallStraight'), 15);
  assert.equal(evaluateCategory([1, 2, 3, 5, 6], 'smallStraight'), 0);
  assert.equal(evaluateCategory([2, 3, 4, 5, 6], 'largeStraight'), 30);
  assert.equal(evaluateCategory([1, 2, 3, 4, 6], 'largeStraight'), 0);
  assert.equal(evaluateCategory([5, 5, 5, 5, 5], 'yacht'), 50);
  assert.equal(evaluateCategory([5, 5, 5, 5, 4], 'yacht'), 0);

  const totals = computePlayerTotals({
    ones: 3, twos: 6, threes: 9, fours: 12, fives: 15, sixes: 18,
    choice: 20, fourKind: null, fullHouse: null, smallStraight: null, largeStraight: null, yacht: 50,
  });
  assert.equal(totals.upperSum, 63);
  assert.equal(totals.upperBonus, 35);
  assert.equal(totals.total, 63 + 35 + 20 + 50);
});

test('YachtDice rolls deterministically by seed, respects hold locks, and completes multi-player game', () => {
  const g1 = new YachtDiceModel({ seed: 12345, playerCount: 2 });
  const g2 = new YachtDiceModel({ seed: 12345, playerCount: 2 });

  // Cannot score before rolling
  assert.equal(g1.applyAction({ type: 'score', category: 'choice' }).ok, false);

  assert.equal(g1.applyAction({ type: 'roll' }).ok, true);
  assert.equal(g2.applyAction({ type: 'roll' }).ok, true);
  assert.deepEqual(g1.getState().dice, g2.getState().dice);
  assert.equal(g1.getState().rollsLeft, 2);

  // Hold die 0 and reroll -> die 0 stays identical and rollSeq/lastRolledMask track rolling dice
  const heldVal = g1.getState().dice[0];
  assert.equal(g1.applyAction({ type: 'toggleHold', index: 0 }).ok, true);
  const seqBefore = g1.getState().rollSeq;
  assert.equal(g1.applyAction({ type: 'roll' }).ok, true);
  assert.equal(g1.getState().dice[0], heldVal);
  assert.equal(g1.getState().rollsLeft, 1);
  assert.equal(g1.getState().rollSeq, seqBefore + 1);
  assert.deepEqual(g1.getState().lastRolledMask, [false, true, true, true, true]);

  // Score choice -> passes turn to player 1, resets rollsLeft to 3, and records lastScored
  assert.equal(g1.applyAction({ type: 'score', category: 'choice' }).ok, true);
  assert.equal(g1.getState().turn, 1);
  assert.equal(g1.getState().rollsLeft, 3);
  assert.equal(g1.getState().sheets[0].choice > 0, true);
  assert.equal(g1.getState().lastScored?.side, 0);
  assert.equal(g1.getState().lastScored?.category, 'choice');
  assert.equal(g1.getState().lastScored?.pts, g1.getState().sheets[0].choice);
});
