import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createStandardDeck,
  isRedCard,
  formatCardLabel,
  formatCardShort,
  renderPlayingCard,
} from '../../src/games/shared/playingCards.js';
import {
  CardFlightManager,
  computeFlightArcPoints,
} from '../../src/games/shared/cardMotion.js';

test('createStandardDeck builds 52 unique standard cards and optional jokers', () => {
  const d52 = createStandardDeck();
  assert.equal(d52.length, 52);
  assert.equal(new Set(d52.map((c) => c.id)).size, 52);

  const d53 = createStandardDeck({ includeJokers: 1 });
  assert.equal(d53.length, 53);
  assert.equal(d53[52].suit, 'joker');
  assert.equal(formatCardLabel(d53[52]), '鬼牌');
});

test('playingCards formats labels and renders face-up / face-down HTML cleanly', () => {
  const heartA = { id: 'hearts-1', suit: 'hearts', rank: 1 };
  const spadeK = { id: 'spades-13', suit: 'spades', rank: 13 };
  assert.equal(isRedCard(heartA), true);
  assert.equal(isRedCard(spadeK), false);
  assert.equal(formatCardLabel(heartA), '紅心A');
  assert.equal(formatCardShort(spadeK), '♠K');

  const html = renderPlayingCard(heartA, { interactive: true, selected: true, badge: '+20' });
  assert.match(html, /data-card-id="hearts-1"/);
  assert.match(html, /is-red/);
  assert.match(html, /selected/);
  assert.match(html, /\+20/);

  const backHtml = renderPlayingCard({ hidden: true });
  assert.match(backHtml, /is-back/);
});

test('cardMotion computes clear arc trajectories and degrades safely without browser DOM', () => {
  const arc = computeFlightArcPoints(
    { x: 100, y: 400 },
    { x: 300, y: 120 },
    { arcHeight: 32 },
  );
  assert.equal(arc.start.x, 100);
  assert.equal(arc.start.y, 400);
  assert.equal(arc.end.x, 300);
  assert.equal(arc.end.y, 120);
  assert.ok(arc.mid.y < (arc.start.y + arc.end.y) / 2);
  assert.ok(Math.abs(arc.tiltDeg) <= 14);

  const mgr = new CardFlightManager();
  const events = [];
  mgr.play(null, [{ from: 'hand', to: 'table', cardHtml: '<div>card</div>' }], {
    onBusyChange: (busy) => events.push(busy),
  });
  // Without browser DOM, play() finishes cleanly with busy=false and never throws
  assert.equal(mgr.isBusy(), false);
  assert.deepEqual(events, [false]);
});
