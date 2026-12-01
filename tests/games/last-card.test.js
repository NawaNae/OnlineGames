import test from 'node:test';
import assert from 'node:assert/strict';
import { LastCardModel, canCardJumpIn } from '../../src/games/last-card/LastCardModel.js';
import { renderLastCardHtml } from '../../src/games/last-card/LastCardView.js';
import { getGameMeta } from '../../src/games/registry.js';

test('LastCard deals 7 cards per player deterministically and masks opponents in getPublicStateFor', () => {
  const g1 = new LastCardModel({ seed: 100, playerCount: 4, enableSwapTarget: true, enableRotateAll: true });
  const g2 = new LastCardModel({ seed: 100, playerCount: 4, enableSwapTarget: true, enableRotateAll: true });
  assert.deepEqual(g1.serialize(), g2.serialize());

  const s = g1.getState();
  assert.equal(s.playerCount, 4);
  assert.equal(s.hands.length, 4);
  for (const h of s.hands) assert.equal(h.length, 7);

  const pub0 = g1.getPublicStateFor(0);
  assert.equal(pub0.hands[0][0].hidden, undefined);
  assert.equal(pub0.hands[1][0].hidden, true);
  assert.equal(pub0.hands[2][0].hidden, true);
  assert.equal(pub0.drawPile, undefined);
  assert.ok(pub0.drawPileCount > 0);
});

test('LastCard uses dedicated colored swap cards and wild rotate cards instead of 7 and 0', () => {
  const game = new LastCardModel({ seed: 5, playerCount: 3, enableSwapTarget: true, enableRotateAll: true });
  const fullDeck = [...game.hands.flat(), ...game.drawPile, ...game.discardPile];
  const swapCards = fullDeck.filter((c) => c.value === 'swap');
  const rotateCards = fullDeck.filter((c) => c.value === 'wild_rotate');
  assert.equal(swapCards.length, 4);
  assert.deepEqual(new Set(swapCards.map((c) => c.color)), new Set(['red', 'yellow', 'green', 'blue']));
  assert.ok(rotateCards.length >= 2);
  assert.ok(rotateCards.every((c) => c.color === 'wild'));

  const swapState = game.serialize();
  swapState.hands = [
    [{ id: 'rswap', color: 'red', value: 'swap' }, { id: 'bswap', color: 'blue', value: 'swap' }, { id: 'b1', color: 'blue', value: '1' }],
    [{ id: 'g2', color: 'green', value: '2' }, { id: 'g3', color: 'green', value: '3' }],
    [{ id: 'wrot', color: 'wild', value: 'wild_rotate' }, { id: 'y4', color: 'yellow', value: '4' }],
  ];
  swapState.discardPile = [{ id: 'r5', color: 'red', value: '5' }];
  swapState.activeColor = 'red';
  swapState.direction = 1;
  swapState.turn = 0;
  swapState.phase = 'play';
  swapState.pendingDrawCount = 0;
  game.deserialize(swapState);

  assert.equal(game.applyAction({ type: 'play', cardId: 'bswap' }).ok, false);
  assert.equal(game.applyAction({ type: 'play', cardId: 'rswap' }).ok, true);
  assert.equal(game.getState().phase, 'choose_swap_target');

  assert.equal(game.applyAction({ type: 'chooseSwapTarget', targetSide: 1 }).ok, true);
  assert.deepEqual(game.getState().hands[0].map((c) => c.id), ['g2', 'g3']);
  assert.deepEqual(game.getState().hands[1].map((c) => c.id), ['bswap', 'b1']);

  const rotState = game.serialize();
  rotState.turn = 2;
  rotState.activeColor = 'red';
  rotState.discardPile = [{ id: 'r9', color: 'red', value: '9' }];
  rotState.phase = 'play';
  game.deserialize(rotState);

  assert.equal(game.applyAction({ type: 'play', cardId: 'wrot' }).ok, true);
  assert.equal(game.applyAction({ type: 'chooseColor', color: 'green' }).ok, true);
  const afterRot = game.getState();
  assert.equal(afterRot.activeColor, 'green');
  assert.deepEqual(afterRot.hands[0].map((c) => c.id), ['y4']);
  assert.deepEqual(afterRot.hands[1].map((c) => c.id), ['g2', 'g3']);
  assert.deepEqual(afterRot.hands[2].map((c) => c.id), ['bswap', 'b1']);
});

test('LastCard supports allowDrawStacking (+2 on +4 and +4 on +2) and accumulates draw penalty', () => {
  const game = new LastCardModel({ seed: 11, playerCount: 3, allowDrawStacking: true });
  const s = game.serialize();
  s.hands = [
    [{ id: 'rd2', color: 'red', value: 'draw2' }, { id: 'r1', color: 'red', value: '1' }],
    [{ id: 'w4', color: 'wild', value: 'wild4' }, { id: 'g5', color: 'green', value: '5' }],
    [{ id: 'bd2', color: 'blue', value: 'draw2' }, { id: 'y2', color: 'yellow', value: '2' }],
  ];
  s.discardPile = [{ id: 'r3', color: 'red', value: '3' }];
  s.activeColor = 'red';
  s.direction = 1;
  s.turn = 0;
  s.phase = 'play';
  s.pendingDrawCount = 0;
  game.deserialize(s);

  // Player 0 plays +2 -> pendingDrawCount = 2, turn moves to Player 1 (not skipped yet!)
  assert.equal(game.applyAction({ type: 'play', cardId: 'rd2' }).ok, true);
  assert.equal(game.getState().pendingDrawCount, 2);
  assert.equal(game.getState().turn, 1);

  // Player 1 cannot play normal green 5 during draw stack
  assert.equal(game.applyAction({ type: 'play', cardId: 'g5' }).ok, false);

  // Player 1 stacks +4 on +2 and picks yellow -> pendingDrawCount = 6, turn moves to Player 2
  assert.equal(game.applyAction({ type: 'play', cardId: 'w4', chosenColor: 'yellow' }).ok, true);
  assert.equal(game.getState().pendingDrawCount, 6);
  assert.equal(game.getState().activeColor, 'yellow');
  assert.equal(game.getState().turn, 2);

  // Player 2 stacks blue +2 on top of +4 (opposite direction!) -> pendingDrawCount = 8, activeColor = blue, turn = 0
  assert.equal(game.applyAction({ type: 'play', cardId: 'bd2' }).ok, true);
  assert.equal(game.getState().pendingDrawCount, 8);
  assert.equal(game.getState().activeColor, 'blue');
  assert.equal(game.getState().turn, 0);

  // Player 0 has no +2/+4, draws penalty -> draws 8 cards, pendingDrawCount resets to 0, turn = 1
  const beforeLen = game.getState().hands[0].length;
  assert.equal(game.applyAction({ type: 'draw' }).ok, true);
  const after = game.getState();
  assert.equal(after.hands[0].length, beforeLen + 8);
  assert.equal(after.pendingDrawCount, 0);
  assert.equal(after.turn, 1);
  assert.equal(after.phase, 'play');
});

test('LastCard supports allowJumpIn (exact same color & value out-of-turn steal) and LAST callout', () => {
  const game = new LastCardModel({ seed: 15, playerCount: 4, allowJumpIn: true });
  const s = game.serialize();
  s.hands = [
    [{ id: 'r7a', color: 'red', value: '7' }, { id: 'b1', color: 'blue', value: '1' }],
    [{ id: 'g2', color: 'green', value: '2' }, { id: 'y3', color: 'yellow', value: '3' }],
    [{ id: 'r7b', color: 'red', value: '7' }, { id: 'b9', color: 'blue', value: '9' }],
    [{ id: 'y7', color: 'yellow', value: '7' }, { id: 'g4', color: 'green', value: '4' }],
  ];
  s.discardPile = [{ id: 'r2', color: 'red', value: '2' }];
  s.activeColor = 'red';
  s.direction = 1;
  s.turn = 0;
  s.phase = 'play';
  s.pendingDrawCount = 0;
  game.deserialize(s);

  // Player 0 plays red 7 -> normally Player 1's turn
  assert.equal(game.applyAction({ type: 'play', cardId: 'r7a' }).ok, true);
  assert.equal(game.getState().turn, 1);

  // Player 3 has yellow 7 (same value, different color) -> CANNOT jump in!
  assert.equal(canCardJumpIn({ id: 'y7', color: 'yellow', value: '7' }, game.getState().topCard), false);
  assert.equal(game.canSideAct(3, { type: 'jumpIn', cardId: 'y7' }), false);
  assert.equal(game.applyAction({ type: 'jumpIn', side: 3, cardId: 'y7' }).ok, false);

  // Player 2 has exact red 7 -> CAN jump in before Player 1 acts!
  assert.equal(game.canSideAct(2, { type: 'jumpIn', cardId: 'r7b' }), true);
  assert.equal(game.applyAction({ type: 'jumpIn', side: 2, cardId: 'r7b' }).ok, true);

  const afterJump = game.getState();
  // Turn continues from Player 2 -> Player 3!
  assert.equal(afterJump.turn, 3);
  assert.equal(afterJump.lastTransition?.isJumpIn, true);
  assert.equal(afterJump.hands[2].length, 1);
  assert.equal(afterJump.lastVulnerable[2], true);

  // Player 2 calls LAST! safely
  assert.equal(game.applyAction({ type: 'callLast', side: 2 }).ok, true);
  assert.equal(game.getState().lastVulnerable[2], false);
});

test('LastCard renders de-identified geometric cards with LAST branding', () => {
  const backHtml = renderLastCardHtml({ hidden: true });
  const revHtml = renderLastCardHtml({ id: 'rrev', color: 'red', value: 'reverse' });
  const swapHtml = renderLastCardHtml({ id: 'rswap', color: 'red', value: 'swap' });
  const rotHtml = renderLastCardHtml({ id: 'wrot', color: 'wild', value: 'wild_rotate' });

  assert.match(backHtml, /LAST/);
  assert.match(backHtml, /lc-back-prism/);
  assert.match(revHtml, /⇄/);
  assert.match(swapHtml, /lc-art-swap/);
  assert.match(rotHtml, /lc-art-rotate/);
  assert.doesNotMatch(swapHtml, /<ellipse/i);
  assert.doesNotMatch(rotHtml, /<ellipse/i);
});

test('LastCard supports afterDrawRule option: play_drawn (UNO official) vs end_turn (draw ends turn)', () => {
  // 1. Default play_drawn: drawing a playable card enters drawn_play and allows playing it immediately
  const gOfficial = new LastCardModel({ seed: 21, playerCount: 2 });
  assert.equal(gOfficial.getState().options.afterDrawRule, 'play_drawn');
  const s1 = gOfficial.serialize();
  s1.hands = [
    [{ id: 'b1', color: 'blue', value: '1' }, { id: 'g2', color: 'green', value: '2' }],
    [{ id: 'y3', color: 'yellow', value: '3' }, { id: 'y4', color: 'yellow', value: '4' }],
  ];
  s1.discardPile = [{ id: 'r5', color: 'red', value: '5' }];
  s1.drawPile = [{ id: 'r8', color: 'red', value: '8' }]; // playable red 8 at top of drawPile
  s1.activeColor = 'red';
  s1.turn = 0;
  s1.phase = 'play';
  s1.pendingDrawCount = 0;
  gOfficial.deserialize(s1);

  assert.equal(gOfficial.applyAction({ type: 'draw' }).ok, true);
  assert.equal(gOfficial.getState().phase, 'drawn_play');
  assert.equal(gOfficial.getState().turn, 0);
  assert.equal(gOfficial.getState().drawnCardId, 'r8');
  assert.equal(gOfficial.applyAction({ type: 'play', cardId: 'r8' }).ok, true);
  assert.equal(gOfficial.getState().turn, 1);
  assert.equal(gOfficial.getState().topCard.id, 'r8');

  // 2. end_turn: drawing even a playable card immediately ends turn and moves to next player
  const gEndTurn = new LastCardModel({ seed: 21, playerCount: 2, afterDrawRule: 'end_turn' });
  assert.equal(gEndTurn.getState().options.afterDrawRule, 'end_turn');
  const s2 = gEndTurn.serialize();
  s2.hands = [
    [{ id: 'b1', color: 'blue', value: '1' }, { id: 'g2', color: 'green', value: '2' }],
    [{ id: 'y3', color: 'yellow', value: '3' }, { id: 'y4', color: 'yellow', value: '4' }],
  ];
  s2.discardPile = [{ id: 'r5', color: 'red', value: '5' }];
  s2.drawPile = [{ id: 'r8', color: 'red', value: '8' }];
  s2.activeColor = 'red';
  s2.turn = 0;
  s2.phase = 'play';
  s2.pendingDrawCount = 0;
  gEndTurn.deserialize(s2);

  assert.equal(gEndTurn.applyAction({ type: 'draw' }).ok, true);
  assert.equal(gEndTurn.getState().phase, 'play');
  assert.equal(gEndTurn.getState().turn, 1);
  assert.equal(gEndTurn.getState().drawnCardId, null);
  assert.equal(gEndTurn.getState().hands[0].length, 3);
  assert.equal(gEndTurn.getState().lastTransition?.kind, 'draw');

  // 3. Serialize / deserialize preserves afterDrawRule
  const copy = new LastCardModel({ seed: 1 });
  copy.deserialize(gEndTurn.serialize());
  assert.equal(copy.getState().options.afterDrawRule, 'end_turn');

  // 4. Registry exposes afterDrawRule segmented setting with both options
  const meta = getGameMeta('last-card');
  const ruleOpt = meta.settingsSchema.find((x) => x.key === 'afterDrawRule');
  assert.ok(ruleOpt);
  assert.equal(ruleOpt.type, 'segmented');
  assert.deepEqual(
    ruleOpt.options.map((o) => o.value),
    ['play_drawn', 'end_turn'],
  );
});
