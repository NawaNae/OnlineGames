import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createStandardDeck,
  isRedCard,
  formatCardLabel,
  formatCardShort,
  renderPlayingCard,
} from '../../src/games/_shared/playingCards.js';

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
