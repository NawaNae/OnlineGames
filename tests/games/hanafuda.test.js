import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HanafudaModel,
  HANAFUDA_DECK,
  evaluateYaku,
  groupCapturedCards,
} from '../../src/games/hanafuda/HanafudaModel.js';
import {
  HANAFUDA_ART_VIEWBOX,
  MONTH_ACCENTS,
  renderHanafudaArtwork,
} from '../../src/games/hanafuda/HanafudaArt.js';

test('Hanafuda deck has 48 unique cards across 12 months and deals deterministically', () => {
  assert.equal(HANAFUDA_DECK.length, 48);
  const g1 = new HanafudaModel({ seed: 2026 });
  const g2 = new HanafudaModel({ seed: 2026 });
  assert.deepEqual(g1.serialize(), g2.serialize());

  const s = g1.getState();
  assert.equal(s.hands[0].length, 8);
  assert.equal(s.hands[1].length, 8);
  assert.equal(s.field.length, 8);
  assert.equal(s.deckCount, 24);
  assert.equal(s.phase, 'play_hand');
  assert.equal(s.winner, null);

  // Field must not contain 4 cards of the same month
  const monthCounts = new Map();
  for (const c of s.field) {
    monthCounts.set(c.month, (monthCounts.get(c.month) || 0) + 1);
  }
  for (const cnt of monthCounts.values()) {
    assert.ok(cnt < 4);
  }
});

test('Hanafuda masks opponent hand and deck in getPublicStateFor (fog of war)', () => {
  const game = new HanafudaModel({ seed: 99 });
  const p0 = game.getPublicStateFor(0);
  const p1 = game.getPublicStateFor(1);

  assert.equal(p0.hands[0].every((c) => !c.hidden && c.id), true);
  assert.equal(p0.hands[1].every((c) => c.hidden === true && c.id === undefined), true);
  assert.equal(p0.deck, undefined);
  assert.equal(p0.deckCount, 24);

  assert.equal(p1.hands[1].every((c) => !c.hidden && c.id), true);
  assert.equal(p1.hands[0].every((c) => c.hidden === true && c.id === undefined), true);

  // Spectator (-1) cannot see either player's hand while game is active
  const spec = game.getPublicStateFor(-1);
  assert.equal(spec.hands[0].every((c) => c.hidden === true), true);
  assert.equal(spec.hands[1].every((c) => c.hidden === true), true);
});

test('Hanafuda evaluates classic Koi-Koi Yaku accurately', () => {
  const byId = (id) => HANAFUDA_DECK.find((c) => c.id === id);

  // 五光 (10 pts)
  const goko = evaluateYaku([byId('1-1'), byId('3-1'), byId('8-1'), byId('11-1'), byId('12-1')]);
  assert.equal(goko.totalPoints, 10);
  assert.ok(goko.yaku.some((y) => y.name === '五光'));

  // 豬鹿蝶 (5 pts) + 赤短 (5 pts)
  const combo = evaluateYaku([
    byId('7-1'), byId('10-1'), byId('6-1'), // Boar, Deer, Butterfly
    byId('1-2'), byId('2-2'), byId('3-2'),  // Akatan (Red poetry ribbons)
  ]);
  assert.equal(combo.totalPoints, 10);
  assert.ok(combo.yaku.some((y) => y.name === '豬鹿蝶'));
  assert.ok(combo.yaku.some((y) => y.name === '赤短'));

  // 花見酒 (5) + 月見酒 (5)
  const sake = evaluateYaku([byId('3-1'), byId('8-1'), byId('9-1')]);
  assert.equal(sake.totalPoints, 10);
  assert.ok(sake.yaku.some((y) => y.name === '花見酒'));
  assert.ok(sake.yaku.some((y) => y.name === '月見酒'));

  // 素札 10 cards = 1 pt, 12 cards = 3 pts
  const chaffCards = HANAFUDA_DECK.filter((c) => c.type === 'chaff').slice(0, 12);
  const kasu = evaluateYaku(chaffCards);
  assert.equal(kasu.totalPoints, 3);
  assert.ok(kasu.yaku.some((y) => y.name.includes('素札')));
});

test('Hanafuda handles matching capture, choice when 2 field cards match, and Koi-Koi / Shobu decision', () => {
  const game = new HanafudaModel({ seed: 42 });
  const byId = (id) => HANAFUDA_DECK.find((c) => c.id === id);

  // Craft deterministic state where Player 0 holds Pine Crane (1-1),
  // field has 2 Pine chaff cards (1-3, 1-4), and top of deck is Cherry Curtain (3-1) with no match.
  // Player 0 already captured 8-1 (Moon) and 12-1 (Phoenix), so capturing 1-1 completes 三光 (5 pts)!
  game.deserialize({
    seed: 42,
    turn: 0,
    phase: 'play_hand',
    hands: [
      [byId('1-1'), byId('2-3')],
      [byId('4-3'), byId('5-3')],
    ],
    field: [byId('1-3'), byId('1-4'), byId('6-3')],
    deck: [byId('3-1'), byId('7-3'), byId('9-3')],
    captured: [
      [byId('8-1'), byId('12-1')],
      [],
    ],
    koikoiCount: [0, 0],
    lastYakuPoints: [0, 0],
    pendingCard: null,
    pendingSource: null,
    lastEvent: null,
    winner: null,
    finalScore: null,
  });

  // Playing 1-1 against 2 Pine cards enters choose_hand_match
  const r1 = game.applyAction({ type: 'playHand', cardId: '1-1' });
  assert.equal(r1.ok, true);
  assert.equal(game.getState().phase, 'choose_hand_match');

  // Choose field card 1-3 -> captures 1-1 & 1-3, auto-draws 3-1 onto field, forms 三光 -> koikoi_choice!
  const r2 = game.applyAction({ type: 'chooseMatch', targetFieldId: '1-3' });
  assert.equal(r2.ok, true);
  const stAfterMatch = game.getState();
  assert.equal(stAfterMatch.phase, 'koikoi_choice');
  assert.equal(stAfterMatch.turn, 0);
  assert.ok(stAfterMatch.actionSeq > 0);
  assert.ok(stAfterMatch.turnSteps.some((s) => s.kind === 'hand_capture'));
  assert.ok(stAfterMatch.turnSteps.some((s) => s.kind === 'deck_flip_place' && s.card?.id === '3-1'));

  // Calling Koi-Koi continues game and passes turn to Player 1
  const r3 = game.applyAction({ type: 'decision', choice: 'koikoi' });
  assert.equal(r3.ok, true);
  assert.equal(game.getState().phase, 'play_hand');
  assert.equal(game.getState().turn, 1);
  assert.equal(game.getState().koikoiCount[0], 1);

  // Also test Shobu immediately ending the game with score
  const gShobu = new HanafudaModel({ seed: 42 });
  gShobu.deserialize(game.serialize());
  // Rewind to koikoi_choice via fresh setup
  gShobu.deserialize({
    seed: 42,
    turn: 0,
    phase: 'koikoi_choice',
    hands: [[byId('2-3')], [byId('4-3')]],
    field: [byId('1-4'), byId('6-3'), byId('3-1')],
    deck: [byId('7-3')],
    captured: [[byId('8-1'), byId('12-1'), byId('1-1'), byId('1-3')], []],
    koikoiCount: [0, 0],
    lastYakuPoints: [0, 0],
    pendingCard: null,
    pendingSource: null,
    lastEvent: null,
    winner: null,
    finalScore: null,
  });
  assert.equal(gShobu.applyAction({ type: 'decision', choice: 'shobu' }).ok, true);
  const end = gShobu.getState();
  assert.equal(end.winner, 0);
  assert.equal(end.finalScore.points, 5);
});

test('Hanafuda artwork renders authentic month botanicals and distinct special motifs for all 48 cards', () => {
  assert.equal(HANAFUDA_ART_VIEWBOX, '0 0 80 104');
  for (let m = 1; m <= 12; m += 1) {
    assert.ok(MONTH_ACCENTS[m], `month ${m} accent color exists`);
  }

  const chaffArtByMonth = new Map();
  const specialArtSet = new Set();

  for (const card of HANAFUDA_DECK) {
    const svg = renderHanafudaArtwork(card);
    assert.equal(typeof svg, 'string');
    assert.ok(svg.length > 80, `card ${card.id} (${card.name}) should render rich SVG artwork`);
    assert.ok(svg.includes(`data-plant="${card.month}"`), `card ${card.id} should include month ${card.month} plant layer`);

    if (card.type === 'chaff') {
      assert.ok(svg.includes('data-rank="chaff"'), `chaff card ${card.id} should mark subtle chaff layer`);
      if (!chaffArtByMonth.has(card.month)) {
        chaffArtByMonth.set(card.month, svg);
      }
    } else {
      assert.ok(svg.includes(`data-motif="${card.art}"`), `special card ${card.id} should render motif ${card.art}`);
      specialArtSet.add(`${card.month}:${card.art}:${svg}`);
    }
  }

  // Every month's chaff plant must be visually distinct from every other month
  const uniqueChaffSvgs = new Set(chaffArtByMonth.values());
  assert.equal(uniqueChaffSvgs.size, 12, 'all 12 months should have distinct botanical chaff art');

  // All 24 special cards (5 bright + 9 animal + 10 ribbon across distinct months) are distinct
  assert.equal(specialArtSet.size, 24, 'all 24 special cards should render distinct combined artworks');

  // Spot-check iconic motifs requested: crane+sun, moon, rainman+umbrella+frog, phoenix, boar, deer, butterfly, sake
  assert.ok(renderHanafudaArtwork(HANAFUDA_DECK.find((c) => c.id === '1-1')).includes('data-motif="crane"'));
  assert.ok(renderHanafudaArtwork(HANAFUDA_DECK.find((c) => c.id === '8-1')).includes('data-motif="moon"'));
  assert.ok(renderHanafudaArtwork(HANAFUDA_DECK.find((c) => c.id === '11-1')).includes('data-motif="rainman"'));
  assert.ok(renderHanafudaArtwork(HANAFUDA_DECK.find((c) => c.id === '12-1')).includes('data-motif="phoenix"'));
  assert.ok(renderHanafudaArtwork(HANAFUDA_DECK.find((c) => c.id === '7-1')).includes('data-motif="boar"'));
  assert.ok(renderHanafudaArtwork(HANAFUDA_DECK.find((c) => c.id === '10-1')).includes('data-motif="deer"'));
  assert.ok(renderHanafudaArtwork(HANAFUDA_DECK.find((c) => c.id === '6-1')).includes('data-motif="butterfly"'));
  assert.ok(renderHanafudaArtwork(HANAFUDA_DECK.find((c) => c.id === '9-1')).includes('壽'));
});

test('groupCapturedCards groups captured cards by rank order (光/種/短/素) and sorts by month', () => {
  const byId = (id) => HANAFUDA_DECK.find((c) => c.id === id);
  const mixed = [
    byId('10-3'), // chaff 10月
    byId('8-1'),  // bright 8月
    byId('10-2'), // ribbon 10月
    byId('1-3'),  // chaff 1月
    byId('7-1'),  // animal 7月
    byId('1-1'),  // bright 1月
    byId('6-1'),  // animal 6月
    byId('1-2'),  // ribbon 1月
  ];

  const groups = groupCapturedCards(mixed);
  assert.deepEqual(groups.map((g) => g.type), ['bright', 'animal', 'ribbon', 'chaff']);
  assert.deepEqual(groups.map((g) => g.label), ['光', '種', '短', '素']);
  assert.deepEqual(groups[0].cards.map((c) => c.id), ['1-1', '8-1']);
  assert.deepEqual(groups[1].cards.map((c) => c.id), ['6-1', '7-1']);
  assert.deepEqual(groups[2].cards.map((c) => c.id), ['1-2', '10-2']);
  assert.deepEqual(groups[3].cards.map((c) => c.id), ['1-3', '10-3']);

  // Empty capture returns 4 empty groups cleanly
  const emptyGroups = groupCapturedCards([]);
  assert.equal(emptyGroups.length, 4);
  assert.equal(emptyGroups.every((g) => g.cards.length === 0), true);
});
